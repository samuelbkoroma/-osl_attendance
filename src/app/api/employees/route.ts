import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { generateTempPassword } from "@/lib/password"
import { canRemoveEmployee, type RemovalMode } from "@/lib/permissions"
import type { EmployeeRank } from "@/types"

const USER_ROLES = ["super_admin", "hr_admin", "hr_officer", "branch_manager", "employee"] as const
const EMPLOYMENT_STATUSES = ["active", "inactive", "on_leave", "terminated"] as const
const EMPLOYEE_RANKS = [
  "ceo",
  "director",
  "senior_manager",
  "manager",
  "staff",
  "temporary_staff",
  "intern",
] as const

async function getCaller(): Promise<{
  userId: string
  role: string
  employeeId: string | null
  branchId: string | null
  rank: EmployeeRank | null
} | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const admin = createAdminClient()
  const { data: profile } = await admin
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle()
  if (!profile || (profile as { is_active: boolean }).is_active === false) return null

  const { data: employee } = await admin
    .from("employees")
    .select("id, branch_id, rank")
    .eq("user_id", user.id)
    .maybeSingle()

  return {
    userId: user.id,
    role: (profile as { role: string }).role,
    employeeId: (employee as { id: string } | null)?.id ?? null,
    branchId: (employee as { branch_id: string } | null)?.branch_id ?? null,
    rank: (employee as { rank: EmployeeRank } | null)?.rank ?? null,
  }
}

interface RemovalTargetRow {
  id: string
  user_id: string | null
  full_name: string
  work_email: string | null
  branch_id: string
  rank: EmployeeRank
  employment_status: string
  role: string | null
}

/** Loads the employee plus their linked profile role for authorization. */
async function loadRemovalTarget(
  admin: ReturnType<typeof createAdminClient>,
  employeeId: string
): Promise<RemovalTargetRow | null> {
  const { data: employee } = await admin
    .from("employees")
    .select("id, user_id, full_name, work_email, branch_id, rank, employment_status")
    .eq("id", employeeId)
    .maybeSingle()

  if (!employee) return null

  let role: string | null = null
  if (employee.user_id) {
    const { data: profile } = await admin
      .from("profiles")
      .select("role")
      .eq("id", employee.user_id)
      .maybeSingle()
    role = (profile as { role: string } | null)?.role ?? null
  }

  return { ...(employee as Omit<RemovalTargetRow, "role">), role }
}

async function writeAudit(
  admin: ReturnType<typeof createAdminClient>,
  actor: { userId: string; role: string },
  action: string,
  employeeId: string,
  details: Record<string, unknown>
) {
  await admin.from("audit_logs").insert({
    actor_id: actor.userId,
    actor_role: actor.role,
    action,
    entity: "employees",
    entity_id: employeeId,
    details,
  })
}

function isHrAdmin(role: string): boolean {
  return role === "super_admin" || role === "hr_admin"
}

export async function POST(request: Request) {
  try {
    const caller = await getCaller()
    if (!caller) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }
    if (!isHrAdmin(caller.role)) {
      return NextResponse.json({ error: "Only HR administrators can add employees" }, { status: 403 })
    }

    const body = await request.json()
    const {
      full_name,
      email,
      phone,
      branch_id,
      department_id,
      team_id,
      job_title,
      schedule_id,
      hire_date,
      role = "employee",
      employment_status = "active",
      rank = "staff",
      manager_id = null,
    } = body ?? {}

    if (!full_name?.trim() || !email?.trim() || !branch_id || !schedule_id) {
      return NextResponse.json(
        { error: "Full name, email, branch and work schedule are required" },
        { status: 400 }
      )
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json({ error: "Enter a valid work email" }, { status: 400 })
    }
    if (!USER_ROLES.includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 })
    }
    if (!EMPLOYMENT_STATUSES.includes(employment_status)) {
      return NextResponse.json({ error: "Invalid employment status" }, { status: 400 })
    }
    if (!EMPLOYEE_RANKS.includes(rank)) {
      return NextResponse.json({ error: "Invalid rank" }, { status: 400 })
    }

    const admin = createAdminClient()
    const tempPassword = generateTempPassword(10)

    // One login per work email — reject duplicates before creating the auth
    // user (which reuse of the same email would otherwise silently duplicate).
    const normalisedEmail = email?.trim().toLowerCase()
    const { data: existingEmployee } = await admin
      .from("employees")
      .select("id")
      .eq("work_email", normalisedEmail)
      .maybeSingle()
    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id")
      .eq("email", normalisedEmail)
      .maybeSingle()
    if (existingEmployee || existingProfile) {
      return NextResponse.json(
        { error: "An account already exists with this email. Reset their password instead of creating a new account." },
        { status: 409 }
      )
    }

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: full_name.trim(),
        role,
        must_change_password: true,
      },
    })

    if (createError || !created.user) {
      const message = createError?.message ?? "Failed to create the login account"
      return NextResponse.json({ error: message }, { status: 400 })
    }

    const { data: employee, error: insertError } = await admin
      .from("employees")
      .insert({
        user_id: created.user.id,
        full_name: full_name.trim(),
        work_email: email.trim().toLowerCase(),
        phone: phone?.trim() || null,
        branch_id,
        department_id: department_id || null,
        team_id: team_id || null,
        job_title: job_title?.trim() || null,
        schedule_id,
        hire_date: hire_date || null,
        employment_status,
        rank,
        manager_id: manager_id || null,
        created_by: caller.userId,
      })
      .select("*")
      .single()

    if (insertError) {
      await admin.auth.admin.deleteUser(created.user.id)
      return NextResponse.json({ error: insertError.message }, { status: 400 })
    }

    // Queue welcome email for the new employee
    try {
      await admin.from("email_outbox").insert({
        to_email: email.trim().toLowerCase(),
        subject: "Welcome to Orange Sierra Leone Attendance System",
        category: "auth.welcome",
        reference: `welcome:${created.user.id}`,
        body_html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #ff7900;">Welcome, ${full_name.trim()}!</h2>
            <p>Your attendance account has been created. You can now log in to record your attendance and manage leave.</p>
            <div style="background: #f4f4f4; padding: 15px; border-radius: 8px; margin: 20px 0;">
              <p style="margin: 0;"><strong>Staff ID / Email:</strong> ${email.trim().toLowerCase()}</p>
              <p style="margin: 5px 0 0 0;"><strong>Temporary Password:</strong> <code style="background: #eee; padding: 2px 4px;">${tempPassword}</code></p>
            </div>
            <p>For security, you will be required to change this password upon your first login.</p>
            <p>Best regards,<br/>Orange SL HR Team</p>
          </div>
        `,
        body_text: `Welcome ${full_name.trim()}! Your attendance account is ready. Login with ${email.trim().toLowerCase()} and temporary password: ${tempPassword}. You must change this password on first login.`,
      })
    } catch (emailErr) {
      console.error("Failed to queue welcome email:", emailErr)
      // We don't fail the employee creation if the email queue fails, 
      // since the HR admin still gets the password in the response.
    }

    return NextResponse.json({ employee, tempPassword })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    )
  }
}

export async function PATCH(request: Request) {
  try {
    const caller = await getCaller()
    if (!caller) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }

    const body = await request.json()
    const admin = createAdminClient()

    if (body.action === "restore_employee") {
      const { employeeId } = body
      if (!employeeId) return NextResponse.json({ error: "employeeId is required" }, { status: 400 })

      const target = await loadRemovalTarget(admin, employeeId)
      if (!target) return NextResponse.json({ error: "Employee not found" }, { status: 404 })

      const decision = canRemoveEmployee(caller, {
        id: target.id,
        userId: target.user_id,
        branchId: target.branch_id,
        rank: target.rank,
        role: target.role,
      })
      if (!decision.allowed) {
        return NextResponse.json({ error: decision.reason ?? "Insufficient permissions" }, { status: 403 })
      }

      // Restoring is the reverse of a temporary removal: re-activate the record,
      // the profile and (importantly) lift the auth ban so sign-in works again.
      const { error: empError } = await admin
        .from("employees")
        .update({ employment_status: "active" })
        .eq("id", employeeId)
      if (empError) return NextResponse.json({ error: empError.message }, { status: 400 })

      if (target.user_id) {
        await admin.from("profiles").update({ is_active: true }).eq("id", target.user_id)
        const { error: banError } = await admin.auth.admin.updateUserById(target.user_id, {
          ban_duration: "none",
        })
        if (banError) {
          return NextResponse.json(
            { error: `Employee restored but the sign-in account could not be updated: ${banError.message}` },
            { status: 400 }
          )
        }
      }

      await writeAudit(admin, caller, "employee.restored", employeeId, {
        full_name: target.full_name,
      })

      return NextResponse.json({ success: true })
    }

    if (!isHrAdmin(caller.role)) {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 })
    }

    if (body.action === "reset_password") {
      const { employeeId } = body
      if (!employeeId) return NextResponse.json({ error: "employeeId is required" }, { status: 400 })

      const { data: employee } = await admin
        .from("employees")
        .select("user_id, full_name")
        .eq("id", employeeId)
        .maybeSingle()

      const userId = (employee as { user_id: string | null } | null)?.user_id
      if (!userId || !employee) {
        return NextResponse.json({ error: "Employee has no linked login account" }, { status: 400 })
      }

      const tempPassword = generateTempPassword(10)
      const { error } = await admin.auth.admin.updateUserById(userId, { password: tempPassword })
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })

      await admin.from("profiles").update({ must_change_password: true }).eq("id", userId)

      return NextResponse.json({ success: true, tempPassword })
    }

    if (body.action === "set_role") {
      const { userId, role } = body
      if (!userId || !USER_ROLES.includes(role)) {
        return NextResponse.json({ error: "userId and a valid role are required" }, { status: 400 })
      }
      if (userId === caller.userId) {
        return NextResponse.json({ error: "You cannot change your own role" }, { status: 400 })
      }

      const { data: target } = await admin.auth.admin.getUserById(userId)
      if (!target?.user) return NextResponse.json({ error: "User not found" }, { status: 404 })

      const { error: metaError } = await admin.auth.admin.updateUserById(userId, {
        user_metadata: { ...(target.user.user_metadata ?? {}), role },
      })
      if (metaError) return NextResponse.json({ error: metaError.message }, { status: 400 })

      const { error: profileError } = await admin.from("profiles").update({ role }).eq("id", userId)
      if (profileError) return NextResponse.json({ error: profileError.message }, { status: 400 })

      return NextResponse.json({ success: true })
    }

    if (body.action === "set_profile_active") {
      const { userId, isActive } = body
      if (!userId || typeof isActive !== "boolean") {
        return NextResponse.json({ error: "userId and isActive are required" }, { status: 400 })
      }
      if (userId === caller.userId) {
        return NextResponse.json({ error: "You cannot deactivate your own account" }, { status: 400 })
      }

      const { error } = await admin.from("profiles").update({ is_active: isActive }).eq("id", userId)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })

      // profiles.is_active alone does not end an active session: the user
      // keeps their cookie until it expires. Banning the auth user blocks
      // token refresh, which signs them out for real.
      const { data: target } = await admin.auth.admin.getUserById(userId)
      if (target?.user) {
        const { error: banError } = await admin.auth.admin.updateUserById(userId, {
          ban_duration: isActive ? "none" : "876000h",
        })
        if (banError) {
          return NextResponse.json(
            { error: `Profile updated but the sign-in account could not be updated: ${banError.message}` },
            { status: 400 }
          )
        }
      }

      return NextResponse.json({ success: true })
    }

    if (body.action === "terminate_employee") {
      const { employeeId } = body
      if (!employeeId) return NextResponse.json({ error: "employeeId is required" }, { status: 400 })

      const { data: employee } = await admin
        .from("employees")
        .select("id, user_id, full_name")
        .eq("id", employeeId)
        .maybeSingle()

      if (!employee) return NextResponse.json({ error: "Employee not found" }, { status: 404 })

      const { error: empErr } = await admin
        .from("employees")
        .update({ employment_status: "terminated" })
        .eq("id", employeeId)

      if (empErr) return NextResponse.json({ error: empErr.message }, { status: 400 })

      if (employee.user_id) {
        try {
          await admin.auth.admin.updateUserById(employee.user_id, {
            ban_duration: "876000h",
          })
          await admin.from("profiles").update({ is_active: false }).eq("id", employee.user_id)
        } catch (authErr) {
          console.error("Failed to ban auth user during termination:", authErr)
        }
      }

      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: Request) {
  try {
    const caller = await getCaller()
    if (!caller) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const employeeId = searchParams.get("id")
    const mode = (searchParams.get("mode") ?? "permanent") as RemovalMode

    if (!employeeId) {
      return NextResponse.json({ error: "Employee ID is required" }, { status: 400 })
    }
    if (mode !== "temporary" && mode !== "permanent") {
      return NextResponse.json({ error: "mode must be temporary or permanent" }, { status: 400 })
    }

    const admin = createAdminClient()
    const target = await loadRemovalTarget(admin, employeeId)
    if (!target) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 })
    }

    const decision = canRemoveEmployee(caller, {
      id: target.id,
      userId: target.user_id,
      branchId: target.branch_id,
      rank: target.rank,
      role: target.role,
    })
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason ?? "Insufficient permissions" }, { status: 403 })
    }

    if (mode === "temporary") {
      // Suspend: keep the employee, placements and history, but make the record
      // inactive and cut off sign-in. Fully reversible via restore_employee.
      const { error: empError } = await admin
        .from("employees")
        .update({ employment_status: "inactive" })
        .eq("id", employeeId)
      if (empError) return NextResponse.json({ error: empError.message }, { status: 400 })

      if (target.user_id) {
        await admin.from("profiles").update({ is_active: false }).eq("id", target.user_id)
        const { error: banError } = await admin.auth.admin.updateUserById(target.user_id, {
          ban_duration: "876000h",
        })
        if (banError) {
          console.error("Failed to suspend auth user:", banError)
        }
      }

      await writeAudit(admin, caller, "employee.suspended", employeeId, {
        full_name: target.full_name,
        mode: "temporary",
      })

      return NextResponse.json({
        success: true,
        message: `${target.full_name} was temporarily removed. History is kept and access can be restored.`,
      })
    }

    // Permanent: erase the login account and the employee row. Attendance,
    // leave and correction history cascade with the employee.
    if (target.user_id) {
      const { error: authError } = await admin.auth.admin.deleteUser(target.user_id)
      if (authError) {
        return NextResponse.json(
          { error: `Could not delete the sign-in account: ${authError.message}` },
          { status: 400 }
        )
      }
    }

    const { error: deleteError } = await admin
      .from("employees")
      .delete()
      .eq("id", employeeId)

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 400 })
    }

    await writeAudit(admin, caller, "employee.deleted", employeeId, {
      full_name: target.full_name,
      mode: "permanent",
      work_email: target.work_email,
    })

    return NextResponse.json({ success: true, message: `Deleted ${target.full_name}` })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    )
  }
}
