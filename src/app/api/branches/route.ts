import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

async function getAdminCaller() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { user: null, role: null }

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle()

  if (!profile || (profile as { is_active: boolean }).is_active === false) {
    return { user: null, role: null }
  }

  return { user, role: (profile as { role: string }).role }
}

/**
 * Delete a branch.
 *
 * Only HR administrators and super admins may do this. A branch with employees
 * or attendance history is never deleted: the history would either be lost or
 * the delete would fail on a foreign key. Deactivate the branch instead.
 */
export async function DELETE(request: Request) {
  try {
    const { user, role } = await getAdminCaller()
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }
    if (role !== "super_admin" && role !== "hr_admin") {
      return NextResponse.json(
        { error: "Only HR administrators can delete branches." },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    if (!id) {
      return NextResponse.json({ error: "Branch ID is required." }, { status: 400 })
    }

    const admin = createAdminClient()

    const { data: branch, error: branchError } = await admin
      .from("branches")
      .select("id, name, code")
      .eq("id", id)
      .maybeSingle()

    if (branchError) {
      return NextResponse.json({ error: branchError.message }, { status: 400 })
    }
    if (!branch) {
      return NextResponse.json({ error: "Branch not found." }, { status: 404 })
    }

    const [{ count: employeeCount, error: employeeError }, { count: attendanceCount, error: attendanceError }] =
      await Promise.all([
        admin.from("employees").select("id", { count: "exact", head: true }).eq("branch_id", id),
        admin.from("attendance_records").select("id", { count: "exact", head: true }).eq("branch_id", id),
      ])

    if (employeeError || attendanceError) {
      return NextResponse.json(
        { error: employeeError?.message ?? attendanceError?.message ?? "Could not check branch usage." },
        { status: 400 }
      )
    }

    if ((employeeCount ?? 0) > 0) {
      return NextResponse.json(
        {
          error: `${branch.name} still has ${employeeCount} employee${
            employeeCount === 1 ? "" : "s"
          }. Move them to another branch first, or deactivate this branch instead.`,
        },
        { status: 409 }
      )
    }

    if ((attendanceCount ?? 0) > 0) {
      return NextResponse.json(
        {
          error: `${branch.name} has attendance history and cannot be deleted. Deactivate it instead so the history stays intact.`,
        },
        { status: 409 }
      )
    }

    const { error: deleteError } = await admin.from("branches").delete().eq("id", id)
    if (deleteError) {
      // Foreign keys from departments/teams/holidays may still exist.
      return NextResponse.json(
        {
          error: `Could not delete ${branch.name}: ${deleteError.message}. Deactivate the branch instead.`,
        },
        { status: 409 }
      )
    }

    await admin.from("audit_logs").insert({
      actor_id: user.id,
      actor_role: role,
      action: "branch.deleted",
      entity: "branches",
      entity_id: id,
      details: { name: branch.name, code: branch.code },
    })

    return NextResponse.json({ success: true, message: `${branch.name} was deleted.` })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    )
  }
}
