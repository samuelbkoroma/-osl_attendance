"use client"

import React, { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/providers/auth-provider"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/layout/page-header"
import { SectionHeading } from "@/components/dashboard"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AvatarUploader } from "@/components/profile/avatar-uploader"
import { QRBadgeModal } from "@/components/attendance/qr-badge-modal"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Callout } from "@/components/ui/callout"
import { useToast } from "@/providers/toast-provider"
import { useMyEmployee, useUpdateAccount } from "@/lib/queries"
import {
  getRoleStyles,
  getRoleLabel,
  formatDate,
  getEmploymentStatusLabel,
  getEmploymentStatusStyles,
  formatScheduleSummary,
  cn,
} from "@/lib/utils"
import { formatWorkDays } from "@/lib/attendance"
import {
  User as UserIcon,
  Lock,
  IdCard,
  Mail,
  Phone,
  CalendarClock,
  Shield,
  Save,
  Building2,
  Briefcase,
  Clock3,
  Pencil,
  CalendarDays,
  Users,
  KeyRound,
  QrCode,
  Eye,
  EyeOff,
} from "lucide-react"

export default function ProfilePage() {
  const { user } = useAuth()
  const router = useRouter()
  const { success, error: toastError } = useToast()

  const myEmployee = useMyEmployee()
  const updateAccount = useUpdateAccount()

  const [fullName, setFullName] = useState("")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [badgeOpen, setBadgeOpen] = useState(false)
  const initializedUserRef = useRef(false)
  const initializedEmployeeRef = useRef(false)

  useEffect(() => {
    if (user && !initializedUserRef.current) {
      initializedUserRef.current = true
      setFullName(user.full_name ?? "")
      setEmail(user.email ?? "")
    }
  }, [user])

  const employee = myEmployee.data?.employee
  const schedule = myEmployee.data?.schedule

  useEffect(() => {
    if (employee && !initializedEmployeeRef.current) {
      initializedEmployeeRef.current = true
      setPhone(employee.phone ?? "")
    }
  }, [employee])

  const emailChanged = email.trim().toLowerCase() !== (user?.email ?? "").trim().toLowerCase()
  const profileChanged =
    fullName.trim() !== (user?.full_name ?? "").trim() ||
    phone.trim() !== (employee?.phone ?? "").trim() ||
    emailChanged

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (fullName.trim().length < 2) {
      toastError("Invalid name", "Enter your full name.")
      return
    }
    if (emailChanged && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toastError("Invalid email", "Enter a valid email address.")
      return
    }
    if (emailChanged && !currentPassword) {
      toastError("Password required", "Enter your current password to change your email.")
      return
    }
    updateAccount.mutate(
      {
        full_name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim().toLowerCase(),
        ...(emailChanged ? { currentPassword } : {}),
      },
      {
        onSuccess: (result) => {
          setCurrentPassword("")
          success(
            result.emailChanged ? "Email updated" : "Profile updated",
            result.emailChanged
              ? "Use your new email address the next time you sign in."
              : "Your profile details were saved."
          )
        },
        onError: (err) => toastError("Update failed", err.message),
      }
    )
  }

  if (!user) {
    return (
      <DashboardLayout title="Profile">
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-64" />
        </div>
      </DashboardLayout>
    )
  }

  const roleStyles = getRoleStyles(user.role)
  const displayName = user.full_name ?? user.email ?? "Employee"

  const details = [
    { label: "Email", value: user.email, icon: Mail },
    { label: "Staff number", value: employee?.employee_no ?? "—", icon: IdCard, mono: true },
    { label: "Phone", value: employee?.phone ?? "—", icon: Phone },
    { label: "Branch", value: employee?.branch?.name ?? "—", icon: Building2 },
    { label: "Department", value: employee?.department?.name ?? "—", icon: Briefcase },
    { label: "Team", value: employee?.team?.name ?? "—", icon: Users },
    { label: "Hire date", value: employee?.hire_date ? formatDate(employee.hire_date) : "—", icon: CalendarClock },
    { label: "Member since", value: formatDate(user.created_at), icon: Shield },
  ]

  return (
    <DashboardLayout title="Profile">
      <div className="mx-auto max-w-4xl space-y-5 sm:space-y-6">
        <PageHeader
          title="My Profile"
          description="Your employee record, schedule and account settings"
          icon={UserIcon}
        />

        <Card className="overflow-hidden">
          <div className="h-20 bg-gradient-to-r from-primary/80 via-primary/50 to-primary/10 sm:h-24" />
          <CardContent className="p-4 sm:p-6">
            <div className="-mt-14 flex flex-col gap-4 sm:-mt-16 sm:flex-row sm:items-end">
              <AvatarUploader
                userId={user.id}
                fullName={displayName}
                avatarUrl={user.avatar_url}
                role={user.role}
              />
              <div className="min-w-0 flex-1 sm:pb-1">
                <h2 className="truncate text-xl font-bold tracking-tight">{displayName}</h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className={roleStyles.badge}>
                    {getRoleLabel(user.role)}
                  </Badge>
                  {employee && (
                    <Badge variant="outline" className="font-mono">
                      {employee.employee_no}
                    </Badge>
                  )}
                  {employee && (
                    <Badge variant="outline" className={getEmploymentStatusStyles(employee.employment_status)}>
                      {getEmploymentStatusLabel(employee.employment_status)}
                    </Badge>
                  )}
                </div>
                {employee?.job_title && (
                  <p className="mt-1.5 text-[13px] text-muted-foreground">{employee.job_title}</p>
                )}
              </div>
              {employee && (
                <div className="sm:pb-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 border-orange-500/30 hover:border-orange-500 hover:bg-orange-500/10 text-xs font-semibold"
                    onClick={() => setBadgeOpen(true)}
                  >
                    <QrCode className="h-4 w-4 text-orange-500" />
                    Digital Badge
                  </Button>
                </div>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-x-6 gap-y-3 border-t pt-5 sm:grid-cols-2">
              {details.map((d) => (
                <div key={d.label} className="flex items-center gap-2.5 text-[13px]">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <d.icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{d.label}</p>
                    <p className={cn("truncate font-medium", d.mono && "font-mono text-[12px]")}>{d.value}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            {schedule ? (
              <Card>
                <CardHeader className="pb-3">
                  <SectionHeading
                    title="Work schedule"
                    description={formatScheduleSummary(schedule)}
                    icon={Clock3}
                  />
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      ["Start", schedule.start_time.slice(0, 5)],
                      ["End", schedule.end_time.slice(0, 5)],
                      ["Grace", `${schedule.grace_minutes} min`],
                      ["Days", formatWorkDays(schedule.work_days)],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-xl bg-muted/40 p-3">
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
                        <p className="mt-0.5 text-[13px] font-semibold tabular-nums">{value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                    <CalendarDays className="h-3.5 w-3.5" />
                    Your schedule is set by HR. Ask them if your working days change.
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-8">
                  <SectionHeading
                    title="Work schedule"
                    description="No schedule is linked to your employee record yet."
                    icon={Clock3}
                  />
                  <p className="mt-2 text-[12.5px] text-muted-foreground">
                    Contact HR if this looks wrong — your check-in times depend on it.
                  </p>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="pb-3">
                <SectionHeading
                  title="Edit profile"
                  description="Update your name, phone, email or profile photo. Branch, department, role and schedule are maintained by HR."
                  icon={Pencil}
                />
              </CardHeader>
              <CardContent className="space-y-5">
                <AvatarUploader
                  userId={user.id}
                  fullName={displayName}
                  avatarUrl={user.avatar_url}
                />
                <form onSubmit={handleSubmit} className="space-y-4 border-t pt-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="fullName">Full name</Label>
                      <Input
                        id="fullName"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                        minLength={2}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone</Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+232 …"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email address</Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                    <p className="text-[11.5px] text-muted-foreground">
                      This is the address you use to sign in. Changing it updates your login and your
                      employee record.
                    </p>
                  </div>
                  {emailChanged && (
                    <div className="space-y-2 rounded-xl border border-orange-500/20 bg-orange-500/5 p-3">
                      <Label htmlFor="currentPassword">Current password</Label>
                      <div className="relative">
                        <Input
                          id="currentPassword"
                          type={showPassword ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Required to change your email"
                          autoComplete="current-password"
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <p className="text-[11.5px] text-muted-foreground">
                        For your security, confirm your password before moving the account to a new email.
                      </p>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="submit" disabled={updateAccount.isPending || !profileChanged}>
                      <Save className="mr-2 h-4 w-4" />
                      {updateAccount.isPending ? "Saving…" : "Save changes"}
                    </Button>
                    {profileChanged && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setFullName(user.full_name ?? "")
                          setPhone(employee?.phone ?? "")
                          setEmail(user.email ?? "")
                          setCurrentPassword("")
                        }}
                      >
                        Reset
                      </Button>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-5">
            <Card>
              <CardHeader className="pb-3">
                <SectionHeading title="Account security" icon={Lock} />
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-[12.5px] leading-5 text-muted-foreground">
                  Use a password only you know, and change it if you think someone else has seen it.
                </p>
                <Button variant="outline" className="w-full" onClick={() => router.push("/change-password")}>
                  <KeyRound className="mr-2 h-4 w-4" />
                  Change password
                </Button>
              </CardContent>
            </Card>

            <Callout variant="tip" title="Need something changed?">
              Branch, department, job title, role and schedule are managed by HR. Ask them to update your record.
            </Callout>
          </div>
        </div>

        {employee && (
          <QRBadgeModal
            open={badgeOpen}
            onOpenChange={setBadgeOpen}
            employee={{
              id: employee.id,
              employee_no: employee.employee_no,
              full_name: employee.full_name,
              job_title: employee.job_title,
              branch: employee.branch,
              department: employee.department,
              rank: employee.rank,
              profile: user,
            }}
          />
        )}
      </div>
    </DashboardLayout>
  )
}
