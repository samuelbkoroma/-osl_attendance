"use client"

import * as React from "react"
import type { Employee } from "@/types"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Callout } from "@/components/ui/callout"
import { useToast } from "@/providers/toast-provider"
import { useDeleteEmployee, useEmployeeAdminAction } from "@/lib/queries"
import { canRemoveEmployee, type RemovalActor, type RemovalMode } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import { AlertTriangle, RotateCcw, Trash2, UserX } from "lucide-react"

interface EmployeeRemovalDialogProps {
  employee: Employee | null
  actor: RemovalActor | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called after a successful removal or restore. */
  onDone?: () => void
}

function ModeCard({
  selected,
  onSelect,
  icon: Icon,
  title,
  description,
  tone = "default",
}: {
  selected: boolean
  onSelect: () => void
  icon: React.ElementType
  title: string
  description: string
  tone?: "default" | "destructive"
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors",
        selected
          ? tone === "destructive"
            ? "border-destructive/50 bg-destructive/[0.06] ring-1 ring-destructive/30"
            : "border-primary/50 bg-primary/[0.05] ring-1 ring-primary/30"
          : "border-border hover:bg-accent/50",
        tone === "destructive" && !selected && "hover:border-destructive/30"
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
          tone === "destructive"
            ? "bg-destructive/10 text-destructive"
            : "bg-primary/10 text-primary"
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="mt-0.5 block text-[12px] leading-5 text-muted-foreground">{description}</span>
      </span>
    </button>
  )
}

export function EmployeeRemovalDialog({
  employee,
  actor,
  open,
  onOpenChange,
  onDone,
}: EmployeeRemovalDialogProps) {
  const { success, warning, error: toastError } = useToast()
  const remove = useDeleteEmployee()
  const adminAction = useEmployeeAdminAction()

  const [mode, setMode] = React.useState<RemovalMode>("temporary")
  const [confirmText, setConfirmText] = React.useState("")

  if (!employee) return null

  const decision = canRemoveEmployee(actor, {
    id: employee.id,
    userId: employee.user_id,
    branchId: employee.branch_id,
    rank: employee.rank,
    role: employee.profile?.role ?? null,
  })

  const isSuspended = employee.employment_status === "inactive"
  const canRestore = decision.allowed && isSuspended && !!employee.user_id
  const isPermanent = mode === "permanent"

  const requiresConfirmation =
    isPermanent &&
    confirmText.trim().toLowerCase() !== employee.employee_no.toLowerCase() &&
    confirmText.trim().toLowerCase() !== employee.full_name.trim().toLowerCase()

  const busy = remove.isPending || adminAction.isPending

  const handleRemove = () => {
    if (!decision.allowed) return
    remove.mutate(
      { id: employee.id, mode },
      {
        onSuccess: () => {
          if (mode === "temporary") {
            warning(
              "Employee suspended",
              `${employee.full_name} can no longer sign in. Their record and history are kept and can be restored.`
            )
          } else {
            success(
              "Employee deleted",
              `${employee.full_name} and their sign-in account were permanently deleted.`
            )
          }
          onOpenChange(false)
          onDone?.()
        },
        onError: (err) => toastError("Could not remove employee", err.message),
      }
    )
  }

  const handleRestore = () => {
    adminAction.mutate(
      { action: "restore_employee", employeeId: employee.id },
      {
        onSuccess: () => {
          success("Access restored", `${employee.full_name} can sign in again.`)
          onOpenChange(false)
          onDone?.()
        },
        onError: (err) => toastError("Restore failed", err.message),
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Remove employee</DialogTitle>
          <DialogDescription>
            {employee.full_name} · <span className="font-mono">{employee.employee_no}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[68vh] space-y-4 overflow-y-auto pr-1">
          {!decision.allowed ? (
            <Callout variant="warning" title="You cannot remove this employee">
              {decision.reason ?? "You do not have permission to remove this employee."}
            </Callout>
          ) : (
            <>
              {canRestore && (
                <Callout
                  variant="info"
                  title="This employee is currently suspended"
                  action={
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleRestore}
                      disabled={busy}
                    >
                      <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                      Restore
                    </Button>
                  }
                >
                  Restoring re-activates their record and sign-in access without touching their history.
                </Callout>
              )}

              <div className="space-y-2" role="radiogroup" aria-label="Removal type">
                <ModeCard
                  selected={mode === "temporary"}
                  onSelect={() => setMode("temporary")}
                  icon={UserX}
                  title="Temporary — suspend"
                  description="Marks the employee inactive and blocks sign-in. The record, attendance, leave and corrections are kept, and access can be restored later."
                />
                <ModeCard
                  selected={mode === "permanent"}
                  onSelect={() => setMode("permanent")}
                  icon={Trash2}
                  title="Permanent — delete"
                  description="Deletes the employee record and sign-in account for good. Attendance, leave and correction history are removed too. This cannot be undone."
                  tone="destructive"
                />
              </div>

              {isPermanent && (
                <>
                  <Callout variant="warning" title="This action is irreversible">
                    To confirm, type the staff ID <span className="font-mono font-semibold">{employee.employee_no}</span>{" "}
                    or the full name below.
                  </Callout>
                  <div className="space-y-2">
                    <Label htmlFor="removal-confirm">Type to confirm</Label>
                    <Input
                      id="removal-confirm"
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      placeholder={employee.employee_no}
                      autoComplete="off"
                    />
                  </div>
                </>
              )}
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          {decision.allowed && (
            <Button
              variant={isPermanent ? "destructive" : "default"}
              onClick={handleRemove}
              disabled={busy || requiresConfirmation}
            >
              {isPermanent ? (
                <>
                  <AlertTriangle className="mr-2 h-4 w-4" />
                  {remove.isPending ? "Deleting…" : "Delete permanently"}
                </>
              ) : (
                <>
                  <UserX className="mr-2 h-4 w-4" />
                  {remove.isPending ? "Suspending…" : "Suspend employee"}
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
