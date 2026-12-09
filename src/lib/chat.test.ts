import { describe, it, expect } from "vitest"
import type { ChatMessage, ChatVisibility, UserRole } from "@/types"

function canUserPostAnnouncement(role: UserRole): boolean {
  return ["super_admin", "hr_admin", "hr_officer", "branch_manager"].includes(role)
}

function resolveVisibility(requested: ChatVisibility, role: UserRole): ChatVisibility {
  if (requested === "directors" && !["super_admin", "hr_admin"].includes(role)) {
    return "all"
  }
  if (requested === "hr_only" && !["super_admin", "hr_admin", "hr_officer"].includes(role)) {
    return "all"
  }
  if (requested === "managers" && !["super_admin", "hr_admin", "hr_officer", "branch_manager"].includes(role)) {
    return "all"
  }
  return requested
}

function canDeleteMessage(message: ChatMessage, userId: string, role: UserRole): boolean {
  return message.author_id === userId || ["super_admin", "hr_admin"].includes(role)
}

describe("Workplace Chat permissions and logic", () => {
  it("allows leadership roles to post announcements", () => {
    expect(canUserPostAnnouncement("super_admin")).toBe(true)
    expect(canUserPostAnnouncement("hr_admin")).toBe(true)
    expect(canUserPostAnnouncement("hr_officer")).toBe(true)
    expect(canUserPostAnnouncement("branch_manager")).toBe(true)
    expect(canUserPostAnnouncement("employee")).toBe(false)
  })

  it("safeguards restricted audience visibility based on RBAC", () => {
    expect(resolveVisibility("directors", "employee")).toBe("all")
    expect(resolveVisibility("hr_only", "employee")).toBe("all")
    expect(resolveVisibility("managers", "employee")).toBe("all")

    expect(resolveVisibility("managers", "branch_manager")).toBe("managers")
    expect(resolveVisibility("directors", "branch_manager")).toBe("all")

    expect(resolveVisibility("hr_only", "hr_officer")).toBe("hr_only")
    expect(resolveVisibility("managers", "hr_officer")).toBe("managers")
    expect(resolveVisibility("directors", "hr_officer")).toBe("all")

    expect(resolveVisibility("directors", "super_admin")).toBe("directors")
    expect(resolveVisibility("hr_only", "hr_admin")).toBe("hr_only")
    expect(resolveVisibility("managers", "super_admin")).toBe("managers")
    expect(resolveVisibility("all", "super_admin")).toBe("all")
  })

  it("permits author or admins to delete messages", () => {
    const msg: ChatMessage = {
      id: "msg-123",
      author_id: "user-alice",
      author_name: "Alice",
      author_role: "employee",
      author_avatar_url: null,
      content: "Hello team",
      visibility: "all",
      recipient_roles: [],
      is_announcement: false,
      created_at: "2026-10-28T10:00:00Z",
      updated_at: "2026-10-28T10:00:00Z",
    }

    expect(canDeleteMessage(msg, "user-alice", "employee")).toBe(true)
    expect(canDeleteMessage(msg, "user-bob", "employee")).toBe(false)
    expect(canDeleteMessage(msg, "user-bob", "super_admin")).toBe(true)
    expect(canDeleteMessage(msg, "user-bob", "hr_admin")).toBe(true)
  })
})
