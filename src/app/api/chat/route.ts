import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import type { ChatVisibility, CreateChatMessageInput } from "@/types"

export async function GET(request: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const limit = Math.min(Math.max(Number.parseInt(searchParams.get("limit") || "100", 10), 1), 200)

    const { data, error } = await supabase
      .from("chat_messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ messages: data ?? [] })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }

    const body: CreateChatMessageInput = await request.json()
    const content = (body.content || "").trim()

    if (!content) {
      return NextResponse.json({ error: "Message content cannot be empty" }, { status: 400 })
    }

    if (content.length > 4000) {
      return NextResponse.json({ error: "Message is too long (maximum 4000 characters)" }, { status: 400 })
    }

    // Fetch author profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, full_name, role, avatar_url, is_active")
      .eq("id", user.id)
      .maybeSingle()

    if (!profile || profile.is_active === false) {
      return NextResponse.json({ error: "User profile inactive or not found" }, { status: 403 })
    }

    const role = profile.role || "employee"
    const isLeadership = ["super_admin", "hr_admin", "hr_officer", "branch_manager"].includes(role)

    let visibility: ChatVisibility = body.visibility || "all"
    let isAnnouncement = !!body.is_announcement

    // Check announcement permission
    if (isAnnouncement && !isLeadership) {
      isAnnouncement = false
    }

    // Check visibility permission
    if (visibility === "directors" && !["super_admin", "hr_admin"].includes(role)) {
      visibility = "all"
    } else if (visibility === "hr_only" && !["super_admin", "hr_admin", "hr_officer"].includes(role)) {
      visibility = "all"
    } else if (visibility === "managers" && !isLeadership) {
      visibility = "all"
    }

    const insertPayload = {
      author_id: user.id,
      author_name: profile.full_name || user.email?.split("@")[0] || "Staff",
      author_role: role,
      author_avatar_url: profile.avatar_url || null,
      content,
      visibility,
      recipient_roles: body.recipient_roles || [],
      is_announcement: isAnnouncement,
    }

    const { data: message, error } = await supabase
      .from("chat_messages")
      .insert(insertPayload)
      .select("*")
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // If an official announcement was made, dispatch in-app notifications
    if (isAnnouncement && message) {
      try {
        const admin = createAdminClient()
        let query = admin.from("profiles").select("id, role").eq("is_active", true).neq("id", user.id)

        if (visibility === "directors") {
          query = query.in("role", ["super_admin", "hr_admin"])
        } else if (visibility === "hr_only") {
          query = query.in("role", ["super_admin", "hr_admin", "hr_officer"])
        } else if (visibility === "managers") {
          query = query.in("role", ["super_admin", "hr_admin", "hr_officer", "branch_manager"])
        }

        const { data: recipients } = await query

        if (recipients && recipients.length > 0) {
          const authorDisplay = profile.full_name || "Management"
          const preview = content.length > 100 ? `${content.slice(0, 97)}...` : content
          const notifications = recipients.map((r) => ({
            user_id: r.id,
            title: `📢 Announcement from ${authorDisplay}`,
            body: preview,
            link: "/chat",
            is_read: false,
          }))

          // Insert in batches if necessary
          await admin.from("notifications").insert(notifications)
        }
      } catch (notifyErr) {
        // Notification failure should not fail the message post
        console.error("Failed to dispatch announcement notifications:", notifyErr)
      }
    }

    return NextResponse.json({ success: true, message })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json({ error: "Message ID is required" }, { status: 400 })
    }

    // RLS policy `chat_messages_delete_own_or_admin` handles authorization
    const { error } = await supabase.from("chat_messages").delete().eq("id", id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    )
  }
}
