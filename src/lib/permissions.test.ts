import { describe, it, expect } from "vitest"
import { canRemoveEmployee, removalScope } from "./permissions"
import type { RemovalActor, RemovalTarget } from "./permissions"

const branch = "branch-1"
const otherBranch = "branch-2"

const hrAdmin: RemovalActor = { userId: "u-hr", role: "hr_admin", branchId: null, rank: "staff" }
const superAdmin: RemovalActor = { userId: "u-super", role: "super_admin", branchId: null, rank: "director" }
const branchHr: RemovalActor = { userId: "u-hr-officer", role: "hr_officer", branchId: branch, rank: "staff" }
const branchManager: RemovalActor = { userId: "u-manager", role: "branch_manager", branchId: branch, rank: "manager" }
const director: RemovalActor = { userId: "u-director", role: "branch_manager", branchId: branch, rank: "director" }
const employee: RemovalActor = { userId: "u-employee", role: "employee", branchId: branch, rank: "staff" }

function target(overrides: Partial<RemovalTarget> = {}): RemovalTarget {
  return { id: "e-1", userId: "u-target", branchId: branch, rank: "staff", role: "employee", ...overrides }
}

describe("removalScope", () => {
  it("gives full scope to admins and directors", () => {
    expect(removalScope(hrAdmin)).toBe("all")
    expect(removalScope(superAdmin)).toBe("all")
    expect(removalScope(director)).toBe("all")
    expect(removalScope({ role: "employee", rank: "ceo" })).toBe("all")
  })

  it("limits branch HR and managers to their branch", () => {
    expect(removalScope(branchHr)).toBe("branch")
    expect(removalScope(branchManager)).toBe("branch")
  })

  it("denies everyone else", () => {
    expect(removalScope(employee)).toBe("none")
    expect(removalScope(null)).toBe("none")
    expect(removalScope({ role: "employee", rank: "staff" })).toBe("none")
  })
})

describe("canRemoveEmployee", () => {
  it("lets admins remove anyone except protected accounts", () => {
    expect(canRemoveEmployee(hrAdmin, target()).allowed).toBe(true)
    expect(canRemoveEmployee(hrAdmin, target({ role: "employee" })).allowed).toBe(true)
    expect(canRemoveEmployee(hrAdmin, target({ role: "super_admin" })).allowed).toBe(false)
    expect(canRemoveEmployee(superAdmin, target({ role: "super_admin" })).allowed).toBe(true)
  })

  it("blocks self-removal by employee id or auth user id", () => {
    expect(canRemoveEmployee(hrAdmin, target({ userId: "u-hr" })).allowed).toBe(false)
    expect(canRemoveEmployee({ ...branchHr, employeeId: "e-1" }, target({ id: "e-1" })).allowed).toBe(false)
  })

  it("scopes branch HR to their own branch and protects directors", () => {
    expect(canRemoveEmployee(branchHr, target()).allowed).toBe(true)
    expect(canRemoveEmployee(branchHr, target({ branchId: otherBranch })).allowed).toBe(false)
    expect(canRemoveEmployee(branchHr, target({ rank: "director" })).allowed).toBe(false)
    expect(canRemoveEmployee(branchHr, target({ rank: "ceo" })).allowed).toBe(false)
    expect(canRemoveEmployee(branchHr, target({ role: "hr_admin" })).allowed).toBe(false)
  })

  it("scopes branch managers and protects senior staff", () => {
    expect(canRemoveEmployee(branchManager, target()).allowed).toBe(true)
    expect(canRemoveEmployee(branchManager, target({ branchId: otherBranch })).allowed).toBe(false)
    expect(canRemoveEmployee(branchManager, target({ rank: "senior_manager" })).allowed).toBe(false)
    expect(canRemoveEmployee(branchManager, target({ rank: "manager" })).allowed).toBe(true)
  })

  it("lets directors and the CEO act globally, but not remove the CEO", () => {
    expect(canRemoveEmployee(director, target({ branchId: otherBranch })).allowed).toBe(true)
    expect(canRemoveEmployee(director, target({ rank: "ceo" })).allowed).toBe(false)
    expect(canRemoveEmployee({ role: "employee", rank: "ceo" }, target({ rank: "director" })).allowed).toBe(true)
  })

  it("denies plain employees", () => {
    expect(canRemoveEmployee(employee, target()).allowed).toBe(false)
    expect(canRemoveEmployee(employee, target({ rank: "intern" })).allowed).toBe(false)
  })
})
