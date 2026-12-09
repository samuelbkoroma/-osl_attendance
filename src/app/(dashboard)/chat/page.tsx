"use client"

import React, { useMemo, useState, useEffect, useRef } from "react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/layout/page-header"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/providers/auth-provider"
import { useToast } from "@/providers/toast-provider"
import {
  useChatMessages,
  useSendChatMessage,
  useDeleteChatMessage,
  useRealtimeInvalidate,
} from "@/lib/queries"
import {
  formatDate,
  formatTime,
  getInitials,
  getRoleStyles,
  getRoleLabel,
  cn,
} from "@/lib/utils"
import type { ChatMessage, ChatVisibility, UserRole } from "@/types"
import {
  MessageSquare,
  Send,
  Megaphone,
  Trash2,
  Lock,
  Globe,
  Search,
  ChevronDown,
  ArrowDown,
} from "lucide-react"

type FilterTab = "all" | "announcements" | "leadership"

function formatMessageDateHeader(isoString: string): string {
  const d = new Date(isoString)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86_400_000)

  if (diffDays === 0) return "Today"
  if (diffDays === 1) return "Yesterday"
  if (diffDays < 7) {
    return d.toLocaleDateString("en-US", { weekday: "long" })
  }
  return formatDate(d)
}

function renderFormattedContent(text: string) {
  const urlRegex = /(https?:\/\/[^\s]+)/g
  const parts = text.split(urlRegex)

  return parts.map((part, i) => {
    if (part.match(urlRegex)) {
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline hover:text-primary/80 break-all font-medium inline-flex items-center gap-0.5"
        >
          {part}
        </a>
      )
    }
    return <span key={i}>{part}</span>
  })
}

export default function WorkplaceChatPage() {
  const { user } = useAuth()
  const { error: toastError, success: toastSuccess } = useToast()

  const [activeTab, setActiveTab] = useState<FilterTab>("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [inputContent, setInputContent] = useState("")
  const [targetVisibility, setTargetVisibility] = useState<ChatVisibility>("all")
  const [isAnnouncement, setIsAnnouncement] = useState(false)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [showScrollBottom, setShowScrollBottom] = useState(false)

  const messagesScrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useRealtimeInvalidate(["chat_messages"], [["chat-messages"]], "realtime-chat-messages")

  const { data: messages = [], isLoading } = useChatMessages(120)
  const sendMutation = useSendChatMessage()
  const deleteMutation = useDeleteChatMessage()

  const userRole = (user?.role || "employee") as UserRole
  const isLeadership = ["super_admin", "hr_admin", "hr_officer", "branch_manager"].includes(userRole)
  const isDirector = ["super_admin", "hr_admin"].includes(userRole)
  const isHr = ["super_admin", "hr_admin", "hr_officer"].includes(userRole)

  const sortedMessages = useMemo(() => {
    return [...messages].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    )
  }, [messages])

  const latestAnnouncement = useMemo(() => {
    const cutoff = Date.now() - 72 * 3600 * 1000
    return [...messages]
      .filter((m) => m.is_announcement && new Date(m.created_at).getTime() > cutoff)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0]
  }, [messages])

  const filteredMessages = useMemo(() => {
    let list = sortedMessages

    if (activeTab === "announcements") {
      list = list.filter((m) => m.is_announcement)
    } else if (activeTab === "leadership") {
      list = list.filter((m) => m.visibility !== "all")
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      list = list.filter(
        (m) =>
          m.content.toLowerCase().includes(q) ||
          (m.author_name && m.author_name.toLowerCase().includes(q)) ||
          (m.author_role && m.author_role.toLowerCase().includes(q))
      )
    }

    return list
  }, [sortedMessages, activeTab, searchQuery])

  const groupedMessages = useMemo(() => {
    const groups: { dateHeader: string; messages: ChatMessage[] }[] = []
    let currentHeader = ""
    let currentBatch: ChatMessage[] = []

    for (const msg of filteredMessages) {
      const header = formatMessageDateHeader(msg.created_at)
      if (header !== currentHeader) {
        if (currentBatch.length > 0) {
          groups.push({ dateHeader: currentHeader, messages: currentBatch })
        }
        currentHeader = header
        currentBatch = [msg]
      } else {
        currentBatch.push(msg)
      }
    }
    if (currentBatch.length > 0) {
      groups.push({ dateHeader: currentHeader, messages: currentBatch })
    }
    return groups
  }, [filteredMessages])

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    if (messagesScrollRef.current) {
      messagesScrollRef.current.scrollTo({
        top: messagesScrollRef.current.scrollHeight,
        behavior,
      })
    }
  }

  useEffect(() => {
    scrollToBottom("auto")
  }, [groupedMessages.length])

  const handleScroll = () => {
    if (!messagesScrollRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = messagesScrollRef.current
    const isUp = scrollHeight - scrollTop - clientHeight > 180
    setShowScrollBottom(isUp)
  }

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const content = inputContent.trim()
    if (!content || sendMutation.isPending) return

    try {
      await sendMutation.mutateAsync({
        content,
        visibility: targetVisibility,
        is_announcement: isAnnouncement && isLeadership,
      })
      setInputContent("")
      setIsAnnouncement(false)
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto"
      }
      setTimeout(() => scrollToBottom("smooth"), 80)
    } catch (err) {
      toastError(
        "Failed to send message",
        err instanceof Error ? err.message : "Please check your network and try again."
      )
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTargetId || deleteMutation.isPending) return
    try {
      await deleteMutation.mutateAsync(deleteTargetId)
      toastSuccess("Message deleted", "The chat message has been removed.")
      setDeleteTargetId(null)
    } catch (err) {
      toastError(
        "Delete failed",
        err instanceof Error ? err.message : "Could not delete this message."
      )
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const visibilityLabel: Record<ChatVisibility, string> = {
    all: "All Staff",
    managers: "Managers & Leads",
    hr_only: "HR Team Only",
    directors: "Directors Only",
    custom: "Custom Group",
  }

  return (
    <DashboardLayout title="Workplace Chat">
      <div className="mx-auto max-w-5xl space-y-4">
        <PageHeader
          title="Workplace Chat"
          description="Real-time workplace announcements, questions, and team collaboration."
          icon={MessageSquare}
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Realtime Active
            </span>
          </div>
        </PageHeader>

        {latestAnnouncement && activeTab !== "announcements" && (
          <div className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-orange-500/10 p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
                <Megaphone className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Latest Announcement
                  </span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs font-medium text-foreground">
                    {latestAnnouncement.author_name} ({getRoleLabel((latestAnnouncement.author_role as UserRole) || "employee")})
                  </span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs text-muted-foreground">
                    {formatTime(latestAnnouncement.created_at)}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-foreground/90 font-medium">
                  {latestAnnouncement.content}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setActiveTab("announcements")}
                className="shrink-0 text-xs text-amber-600 hover:bg-amber-500/15 dark:text-amber-400"
              >
                View all
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5 rounded-xl border border-border/70 bg-card p-1 shadow-sm">
            <Button
              variant={activeTab === "all" ? "default" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("all")}
              className="h-8 rounded-lg text-xs font-semibold"
            >
              All Messages
              <span className="ml-1.5 rounded-full bg-background/20 px-1.5 py-0.2 text-[10px]">
                {sortedMessages.length}
              </span>
            </Button>
            <Button
              variant={activeTab === "announcements" ? "default" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("announcements")}
              className={cn(
                "h-8 rounded-lg text-xs font-semibold gap-1.5",
                activeTab === "announcements"
                  ? "bg-amber-600 hover:bg-amber-700 text-white"
                  : "text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
              )}
            >
              <Megaphone className="h-3.5 w-3.5" />
              Announcements
              <span className="ml-1 rounded-full bg-background/20 px-1.5 py-0.2 text-[10px]">
                {sortedMessages.filter((m) => m.is_announcement).length}
              </span>
            </Button>
            {isLeadership && (
              <Button
                variant={activeTab === "leadership" ? "default" : "ghost"}
                size="sm"
                onClick={() => setActiveTab("leadership")}
                className="h-8 rounded-lg text-xs font-semibold gap-1.5"
              >
                <Lock className="h-3.5 w-3.5" />
                Leadership
              </Button>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search chat or sender..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 pl-8 text-xs rounded-xl bg-card"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <Card className="relative flex flex-col h-[650px] overflow-hidden border border-border/80 shadow-md">
          <div
            ref={messagesScrollRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6"
          >
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex gap-3 items-start">
                    <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                    <div className="space-y-1.5 flex-1 max-w-md">
                      <div className="flex gap-2 items-center">
                        <Skeleton className="h-4 w-28" />
                        <Skeleton className="h-3 w-16" />
                      </div>
                      <Skeleton className="h-16 w-full rounded-2xl" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredMessages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center p-8">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-3">
                  <MessageSquare className="h-8 w-8" />
                </div>
                <h3 className="font-semibold text-foreground text-base">No messages found</h3>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  {searchQuery
                    ? `No messages matched "${searchQuery}". Try a different keyword.`
                    : activeTab === "announcements"
                    ? "No official announcements have been published yet."
                    : "Be the first to share an update, announce an event, or greet the team!"}
                </p>
              </div>
            ) : (
              groupedMessages.map((group) => (
                <div key={group.dateHeader} className="space-y-4">
                  <div className="sticky top-0 z-10 flex justify-center py-1">
                    <span className="rounded-full border border-border/60 bg-background/90 px-3 py-1 text-[11px] font-semibold text-muted-foreground shadow-xs backdrop-blur-md">
                      {group.dateHeader}
                    </span>
                  </div>

                  <div className="space-y-3.5">
                    {group.messages.map((msg) => {
                      const isMe = msg.author_id === user?.id
                      const canDelete =
                        isMe || ["super_admin", "hr_admin"].includes(userRole)
                      const roleStyles = getRoleStyles((msg.author_role as UserRole) || "employee")
                      const roleLabel = getRoleLabel((msg.author_role as UserRole) || "employee")

                      return (
                        <div
                          key={msg.id}
                          className={cn(
                            "group relative flex gap-3 transition-colors",
                            isMe ? "flex-row-reverse" : "flex-row"
                          )}
                        >
                          <Avatar
                            className={cn(
                              "h-9 w-9 shrink-0 ring-2 ring-offset-2 ring-offset-background",
                              roleStyles.ring
                            )}
                          >
                            <AvatarImage
                              src={msg.author_avatar_url || undefined}
                              alt={msg.author_name || "User"}
                            />
                            <AvatarFallback
                              className={cn("text-xs font-semibold", roleStyles.avatar)}
                            >
                              {getInitials(msg.author_name || "User")}
                            </AvatarFallback>
                          </Avatar>

                          <div
                            className={cn(
                              "flex flex-col max-w-[85%] sm:max-w-[75%]",
                              isMe ? "items-end" : "items-start"
                            )}
                          >
                            <div className="flex items-center gap-1.5 mb-1 px-1 text-xs">
                              <span className="font-semibold text-foreground truncate">
                                {isMe ? "You" : msg.author_name || "Unknown"}
                              </span>
                              <Badge
                                variant="outline"
                                className={cn("text-[10px] px-1.5 py-0 h-4 border", roleStyles.badge)}
                              >
                                {roleLabel}
                              </Badge>

                              {msg.visibility !== "all" && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 h-4 border border-blue-500/20 bg-blue-500/10 text-blue-600 dark:text-blue-400 gap-1"
                                >
                                  <Lock className="h-2.5 w-2.5" />
                                  {visibilityLabel[msg.visibility] || msg.visibility}
                                </Badge>
                              )}

                              <span className="text-[10.5px] text-muted-foreground ml-1">
                                {formatTime(msg.created_at)}
                              </span>
                            </div>

                            <div
                              className={cn(
                                "relative rounded-2xl px-4 py-3 text-sm shadow-xs break-words whitespace-pre-wrap leading-relaxed",
                                msg.is_announcement
                                  ? "border-2 border-amber-500/40 bg-gradient-to-br from-amber-500/15 via-amber-500/5 to-transparent text-foreground shadow-amber-500/5"
                                  : isMe
                                  ? "bg-primary text-primary-foreground rounded-tr-sm"
                                  : "border border-border/80 bg-muted/60 text-foreground rounded-tl-sm"
                              )}
                            >
                              {msg.is_announcement && (
                                <div className="flex items-center gap-1.5 mb-1.5 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 border-b border-amber-500/20 pb-1">
                                  <Megaphone className="h-3.5 w-3.5" />
                                  Official Announcement
                                </div>
                              )}

                              <div className={cn("text-[13.5px]", isMe && !msg.is_announcement ? "text-primary-foreground" : "text-foreground")}>
                                {renderFormattedContent(msg.content)}
                              </div>

                              {canDelete && (
                                <div
                                  className={cn(
                                    "absolute top-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center",
                                    isMe ? "-left-8" : "-right-8"
                                  )}
                                >
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTargetId(msg.id)}
                                    title="Delete message"
                                    className="p-1 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {showScrollBottom && (
            <button
              type="button"
              onClick={() => scrollToBottom("smooth")}
              className="absolute bottom-24 right-6 z-20 flex h-9 items-center gap-1.5 rounded-full border border-border/80 bg-background/90 px-3 py-1.5 text-xs font-medium text-foreground shadow-lg backdrop-blur-md transition-transform hover:scale-105"
            >
              <ArrowDown className="h-3.5 w-3.5 text-primary" />
              Latest messages
            </button>
          )}

          <div className="border-t border-border/80 bg-card/95 p-3 sm:p-4 backdrop-blur-md">
            <form onSubmit={handleSend} className="space-y-2.5">
              {isLeadership && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs rounded-lg gap-1.5 font-medium border-border/70"
                        >
                          {targetVisibility === "all" ? (
                            <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-blue-500" />
                          )}
                          <span>Audience: {visibilityLabel[targetVisibility]}</span>
                          <ChevronDown className="h-3 w-3 opacity-60" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-48">
                        <DropdownMenuItem onClick={() => setTargetVisibility("all")}>
                          <Globe className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                          <span>All Staff (Public)</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setTargetVisibility("managers")}>
                          <Lock className="h-3.5 w-3.5 mr-2 text-teal-500" />
                          <span>Managers & Leads</span>
                        </DropdownMenuItem>
                        {isHr && (
                          <DropdownMenuItem onClick={() => setTargetVisibility("hr_only")}>
                            <Lock className="h-3.5 w-3.5 mr-2 text-blue-500" />
                            <span>HR Team Only</span>
                          </DropdownMenuItem>
                        )}
                        {isDirector && (
                          <DropdownMenuItem onClick={() => setTargetVisibility("directors")}>
                            <Lock className="h-3.5 w-3.5 mr-2 text-purple-500" />
                            <span>Directors Only</span>
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <Button
                      type="button"
                      variant={isAnnouncement ? "default" : "outline"}
                      size="sm"
                      onClick={() => setIsAnnouncement(!isAnnouncement)}
                      className={cn(
                        "h-7 text-xs rounded-lg gap-1.5 font-medium transition-all",
                        isAnnouncement
                          ? "bg-amber-600 hover:bg-amber-700 text-white"
                          : "text-muted-foreground hover:text-amber-600 hover:border-amber-500/40"
                      )}
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      <span>{isAnnouncement ? "Official Announcement" : "Mark as Announcement"}</span>
                    </Button>
                  </div>

                  <span className="text-[11px] text-muted-foreground hidden sm:inline">
                    Shift+Enter for newline, Enter to send
                  </span>
                </div>
              )}

              <div className="flex items-end gap-2">
                <div className="relative flex-1">
                  <Textarea
                    ref={textareaRef}
                    rows={1}
                    value={inputContent}
                    onChange={(e) => {
                      setInputContent(e.target.value)
                      e.target.style.height = "auto"
                      e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      isAnnouncement
                        ? "Type an official announcement for the workforce..."
                        : targetVisibility !== "all"
                        ? `Type a message visible only to ${visibilityLabel[targetVisibility]}...`
                        : "Type a message to all staff..."
                    }
                    className="min-h-[44px] max-h-[140px] resize-none rounded-xl py-2.5 px-3.5 text-sm bg-background border-border/80 focus-visible:ring-primary/40 leading-relaxed"
                  />
                  {inputContent.length > 3000 && (
                    <span className="absolute right-2 bottom-1.5 text-[10px] text-muted-foreground">
                      {inputContent.length}/4000
                    </span>
                  )}
                </div>

                <Button
                  type="submit"
                  size="default"
                  disabled={!inputContent.trim() || sendMutation.isPending}
                  className="h-11 px-4 rounded-xl shrink-0 font-semibold gap-1.5 shadow-sm"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Send</span>
                </Button>
              </div>
            </form>
          </div>
        </Card>

        <Dialog open={!!deleteTargetId} onOpenChange={(open) => !open && setDeleteTargetId(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Delete message</DialogTitle>
              <DialogDescription>
                Are you sure you want to permanently delete this message? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="mt-4 gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteTargetId(null)}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeleteConfirm}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? "Deleting..." : "Delete"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  )
}
