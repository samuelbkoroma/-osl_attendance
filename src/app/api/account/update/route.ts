import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface UpdateAccountBody {
  full_name?: string
  phone?: string | null
  email?: string
  currentPassword?: string
}

/**
 * Self-service account update.
 *
 * A signed-in user may change their own display name, phone number and sign-in
 * email. Nothing else is writable here: branch, department, role, rank,
 * schedule and employment status stay HR-managed.
 *
 * The email change is the sensitive part, so it requires the current password
 * and updates the auth login, the profile row and the employee record together.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }

    const body = (await request.json()) as UpdateAccountBody
    const admin = createAdminClient()

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, email, full_name, role, is_active")
      .eq("id", user.id)
      .maybeSingle()

    if (profileError) {
      return NextResponse.json({ error: profileError.message }, { status: 400 })
    }
    if (!profile || (profile as { is_active: boolean }).is_active === false) {
      return NextResponse.json({ error: "This account is not active." }, { status: 403 })
    }

    const { data: employee } = await admin
      .from("employees")
      .select("id, full_name, work_email, phone")
      .eq("user_id", user.id)
      .maybeSingle()

    const profilePatch: Record<string, string | null> = {}
    const employeePatch: Record<string, string | null> = {}

    // ---- Display name ----------------------------------------------------
    if (body.full_name !== undefined) {
      const fullName = String(body.full_name).trim()
      if (fullName.length < 2 || fullName.length > 120) {
        return NextResponse.json(
          { error: "Full name must be between 2 and 120 characters." },
          { status: 400 }
        )
      }
      profilePatch.full_name = fullName
      if (employee) employeePatch.full_name = fullName
    }

    // ---- Phone -----------------------------------------------------------
    if (body.phone !== undefined) {
      if (!employee) {
        return NextResponse.json(
          { error: "No employee record is linked to this account." },
          { status: 400 }
        )
      }
      const phone = body.phone === null ? "" : String(body.phone).trim()
      if (phone.length > 32) {
        return NextResponse.json({ error: "Phone number is too long." }, { status: 400 })
      }
      employeePatch.phone = phone || null
    }

    // ---- Email -----------------------------------------------------------
    // Prefer the auth email: the profile copy can lag behind if it was edited
    // directly in the database. The auth address is always authoritative for
    // password verification and for deciding whether the email really changed.
    const currentEmail = (
      user.email ??
      (profile as { email: string | null }).email ??
      ""
    ).trim().toLowerCase()
    const requestedEmail = body.email === undefined ? null : String(body.email).trim().toLowerCase()

    if (requestedEmail !== null && requestedEmail !== currentEmail) {
      if (!EMAIL_RE.test(requestedEmail)) {
        return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 })
      }
      if (!body.currentPassword) {
        return NextResponse.json(
          { error: "Enter your current password to change your email." },
          { status: 400 }
        )
      }

      // Re-verify the password even though the user is signed in: a stolen
      // session should not be enough to move the account to another inbox.
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email ?? currentEmail,
        password: body.currentPassword,
      })
      if (signInError) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 403 })
      }

      const [{ data: profileMatch }, { data: employeeMatch }] = await Promise.all([
        admin.from("profiles").select("id").eq("email", requestedEmail).neq("id", user.id).maybeSingle(),
        admin
          .from("employees")
          .select("id")
          .eq("work_email", requestedEmail)
          .neq("user_id", user.id)
          .maybeSingle(),
      ])

      if (profileMatch || employeeMatch) {
        return NextResponse.json(
          { error: "That email is already used by another account." },
          { status: 409 }
        )
      }

      const { error: authError } = await admin.auth.admin.updateUserById(user.id, {
        email: requestedEmail,
        email_confirm: true,
        user_metadata: {
          ...(user.user_metadata ?? {}),
          full_name: profilePatch.full_name ?? (profile as { full_name: string | null }).full_name ?? undefined,
        },
      })
      if (authError) {
        return NextResponse.json({ error: authError.message }, { status: 400 })
      }

      profilePatch.email = requestedEmail
      if (employee) employeePatch.work_email = requestedEmail
    } else if (requestedEmail !== null) {
      profilePatch.email = requestedEmail
      if (employee) employeePatch.work_email = requestedEmail
    }

    if (Object.keys(profilePatch).length === 0 && Object.keys(employeePatch).length === 0) {
      return NextResponse.json({ success: true, unchanged: true })
    }

    if (Object.keys(profilePatch).length > 0) {
      const { error } = await admin.from("profiles").update(profilePatch).eq("id", user.id)
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }
    }

    if (employee && Object.keys(employeePatch).length > 0) {
      const { error } = await admin.from("employees").update(employeePatch).eq("id", employee.id)
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }
    }

    const changedEmail = requestedEmail !== null && requestedEmail !== currentEmail
    await admin.from("audit_logs").insert({
      actor_id: user.id,
      actor_role: (profile as { role: string }).role,
      action: changedEmail ? "account.email_changed" : "account.profile_updated",
      entity: "profiles",
      entity_id: user.id,
      details: {
        fields: Object.keys(profilePatch).concat(Object.keys(employeePatch)),
        ...(changedEmail ? { previous_email: currentEmail, new_email: requestedEmail } : {}),
      },
    })

    return NextResponse.json({ success: true, emailChanged: changedEmail })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    )
  }
}
