// ============================================================================
// Removal permissions for employee records.
//
// Allowed actors:
//   * super_admin / hr_admin          -> any branch (permanent or temporary)
//   * CEO / Director (employee rank)  -> any branch (permanent or temporary)
//   * hr_officer (branch HR)          -> own branch only
//   * branch_manager                  -> own branch only, and only peers/juniors
//
// Shared by the API (authoritative check) and the UI (to decide what to show),
// so the rules live in one place. The API must always re-check: the client
// helper is convenience, never security.
// ============================================================================

import type { EmployeeRank, UserRole } from "@/types"

export type RemovalMode = "temporary" | "permanent"
export type RemovalScope = "all" | "branch" | "none"

export interface RemovalActor {
  /** Auth user id of the caller. */
  userId?: string | null
  /** System role from public.profiles. */
  role?: UserRole | string | null
  /** Corporate rank from the caller's employee record. */
  rank?: EmployeeRank | null
  /** Branch the caller belongs to (used for branch-scoped roles). */
  branchId?: string | null
  /** Employee row id of the caller (used for the self-removal guard). */
  employeeId?: string | null
}

export interface RemovalTarget {
  id?: string | null
  /** Auth user id linked to the employee, if any. */
  userId?: string | null
  branchId?: string | null
  rank: EmployeeRank
  /** System role of the linked profile, if any. */
  role?: UserRole | string | null
}

export interface RemovalDecision {
  allowed: boolean
  reason?: string
}

/** Lower number = more senior. */
export const RANK_LEVEL: Record<EmployeeRank, number> = {
  ceo: 0,
  director: 1,
  senior_manager: 2,
  manager: 3,
  staff: 4,
  temporary_staff: 5,
  intern: 6,
}

const GLOBAL_ROLES: string[] = ["super_admin", "hr_admin"]
const GLOBAL_RANKS: EmployeeRank[] = ["ceo", "director"]
const BRANCH_ROLES: string[] = ["hr_officer", "branch_manager"]
const ADMIN_ROLES: string[] = ["super_admin", "hr_admin"]

export function removalScope(actor: RemovalActor | null | undefined): RemovalScope {
  if (!actor) return "none"
  if (GLOBAL_ROLES.includes(actor.role ?? "")) return "all"
  if (actor.rank && GLOBAL_RANKS.includes(actor.rank)) return "all"
  if (BRANCH_ROLES.includes(actor.role ?? "")) return "branch"
  return "none"
}

function isSelf(actor: RemovalActor, target: RemovalTarget): boolean {
  if (actor.employeeId && target.id && actor.employeeId === target.id) return true
  if (actor.userId && target.userId && actor.userId === target.userId) return true
  return false
}

export function canRemoveEmployee(
  actor: RemovalActor | null | undefined,
  target: RemovalTarget
): RemovalDecision {
  const scope = removalScope(actor)
  if (!actor || scope === "none") {
    return { allowed: false, reason: "You do not have permission to remove employees." }
  }

  if (isSelf(actor, target)) {
    return { allowed: false, reason: "You cannot remove your own account." }
  }

  if (scope === "branch" && (!actor.branchId || actor.branchId !== target.branchId)) {
    return { allowed: false, reason: "This employee belongs to another branch." }
  }

  // Protect privileged login accounts from anyone below them.
  if (target.role === "super_admin" && actor.role !== "super_admin") {
    return { allowed: false, reason: "Only a super admin can remove a super admin account." }
  }
  if (target.role === "hr_admin" && !ADMIN_ROLES.includes(actor.role ?? "")) {
    return { allowed: false, reason: "Only an HR administrator can remove another HR administrator." }
  }

  // Full administrators may remove anyone who is not protected above.
  if (ADMIN_ROLES.includes(actor.role ?? "")) return { allowed: true }

  // Directors and the CEO act organisation-wide, but a director cannot remove
  // the CEO.
  if (actor.rank === "ceo") return { allowed: true }
  if (actor.rank === "director") {
    if (target.rank === "ceo") {
      return { allowed: false, reason: "A director cannot remove the CEO." }
    }
    return { allowed: true }
  }

  // Branch HR looks after everyone in their branch apart from directors/CEO.
  if (actor.role === "hr_officer") {
    if (target.rank === "ceo" || target.rank === "director") {
      return { allowed: false, reason: "Branch HR cannot remove a director or the CEO." }
    }
    return { allowed: true }
  }

  // Branch managers may remove peers and juniors in their own branch.
  if (actor.role === "branch_manager") {
    const actorLevel = actor.rank ? RANK_LEVEL[actor.rank] : RANK_LEVEL.manager
    if (RANK_LEVEL[target.rank] < actorLevel) {
      return { allowed: false, reason: "You cannot remove someone more senior than you." }
    }
    return { allowed: true }
  }

  return { allowed: false, reason: "You do not have permission to remove employees." }
}
