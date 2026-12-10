# Orange SL Attendance System — Complete Guide

**System:** Orange Sierra Leone Workforce Attendance Management  
**Live address:** https://oslemployees.vercel.app  
**Time zone:** Africa/Freetown (UTC+0)  
**Daily HR cutoff:** 08:45  
**Document version:** December 2026

This guide explains how the attendance system works for staff, branch managers, HR
officers and administrators. Share it with anyone who needs to use or support the
system. Sections 1–4 apply to everyone; later sections are grouped by role.

---

## Contents

1. [What the system does](#1-what-the-system-does)
2. [Key concepts and terms](#2-key-concepts-and-terms)
3. [Roles and access](#3-roles-and-access)
4. [Signing in and account security](#4-signing-in-and-account-security)
5. [Employee guide](#5-employee-guide)
6. [Branch manager guide](#6-branch-manager-guide)
7. [HR guide](#7-hr-guide)
8. [Daily operating routine](#8-daily-operating-routine)
9. [Notifications and email](#9-notifications-and-email)
10. [Reports, exports and printing](#10-reports-exports-and-printing)
11. [Data rules, permissions and audit](#11-data-rules-permissions-and-audit)
12. [Troubleshooting and FAQ](#12-troubleshooting-and-faq)
13. [Technical and deployment appendix](#13-technical-and-deployment-appendix)

---

## 1. What the system does

The OSL Attendance System is the organisation’s single record of daily staff
attendance. It is a web application that works on desktop and mobile browsers —
there is no app to install.

It is used to:

- record daily clock-in and clock-out times;
- verify that a check-in happened at the correct branch where location is required;
- classify each person as present, late, absent, on leave, on official duty,
  on a rest day or on a holiday;
- freeze an official **08:45 cutoff snapshot** every working day;
- let staff request leave and ask for attendance corrections;
- let staff update their own name, phone, email and profile photo;
- let branch managers review their own team;
- let HR manage employee records, approve requests, correct records, export
  reports and configure the organisation;
- send in-app notifications and email alerts for clock-ins, missed clock-ins
  and daily HR digests;
- keep an audit trail of important administrative actions.

The system does **not** replace payroll. It produces the attendance record that
payroll or HR can use.

---

## 2. Key concepts and terms

### Role vs rank

These are two different things:

- **System role** — what a person can do in the application:
  `super_admin`, `hr_admin`, `hr_officer`, `branch_manager` or `employee`.
- **Corporate rank** — the person’s seniority in the organisation:
  `CEO`, `Director`, `Senior Manager`, `Manager`, `Staff`, `Temporary Staff`,
  `Intern`.

A person can be a senior manager by rank but still have the `employee` system
role. Rank affects seniority and who may remove whom; the system role controls
screen access.

### Work schedule and grace period

Every employee is linked to a **work schedule**. A schedule defines:

- the days of the week the person works;
- the start and end time (night shifts may cross midnight);
- a **grace period** in minutes.

Example: a schedule starting at 08:30 with a 10-minute grace period treats a
check-in up to 08:40 as **present**. A check-in after 08:40 is **late**.

### The 08:45 cutoff

At **08:45 Africa/Freetown** the system takes a frozen snapshot of who has
checked in. This snapshot is the official attendance position for the day:

- anyone who checked in on time is **present at cutoff**;
- anyone who checked in late is **late at cutoff**;
- anyone with no check-in by 08:45 is **absent at cutoff**;
- approved leave, official duty, holidays and rest days are recorded with their
  own status.

Before 08:45 nobody is labelled absent; the cutoff column shows **Not yet**.
After 08:45 the snapshot does not change just because someone clocks in later.
The live status can improve, but the cutoff status remains the official record.
A correction can change the record later if it is approved.

### Attendance statuses

| Status | Meaning |
|---|---|
| **Pending** | The day has started but the person has neither checked in nor reached the point of being absent. |
| **Present** | Checked in within the schedule’s grace period. |
| **Late** | Checked in after the grace period. |
| **Absent** | No check-in by the cutoff (or after the grace deadline). |
| **On Leave** | Approved leave covers the day. |
| **Official Duty** | Approved official-duty leave covers the day. |
| **Rest Day** | The person is not scheduled to work that day. |
| **Holiday** | A public or branch holiday. |

### Attendance source

Each record shows where it came from:

- **Self** — the employee clocked in from their own device;
- **Kiosk** — a shared branch terminal or QR badge scan;
- **Manager** — a branch manager recorded it;
- **HR** — HR recorded or amended it;
- **System** — the cutoff job created or updated it automatically.

### Geofence

A branch can have a latitude, longitude and radius in metres. When **Require
location** is on (for the branch or for the organisation), a self check-in is
only accepted when the device is inside the branch radius. A small tolerance is
added for GPS accuracy. If location is optional, a check-in outside the radius
is still saved but flagged for HR.

### Live status vs cutoff status

- **Live status** is the current classification and can change when someone
  clocks in late, a correction is approved, or leave is approved.
- **Cutoff status** is the frozen 08:45 view and is the figure used in official
  daily reports.

---

## 3. Roles and access

| Role | Typical user | Main access |
|---|---|---|
| **Employee** | All staff | Personal dashboard, clock in/out, own attendance history, leave requests, corrections, profile, notifications, workplace chat. |
| **Branch Manager** | Branch or unit manager | Branch dashboard, team list, own-branch leave approvals, own-branch correction reviews, plus all employee self-service. |
| **HR Officer** | Branch or regional HR | HR cutoff dashboard, attendance records, employee directory, leave approvals, corrections, reports, plus self-service. No system settings. |
| **HR Admin** | HR leadership | Everything an HR Officer can do, plus system settings, branch/schedule configuration, email outbox, audit log and privileged account actions. |
| **Super Admin** | System owner | Full access, including HR Admin capabilities and protection over other administrator accounts. |

### Who can do what

| Action | Employee | Branch Manager | HR Officer | HR Admin / Super Admin |
|---|---|---|---|---|
| Clock in / out | Own record | Own record | Own record | Own record |
| View own attendance | Yes | Yes | Yes | Yes |
| Request leave / correction | Yes | Yes | Yes | Yes |
| Cancel own pending request | Yes | Yes | Yes | Yes |
| View branch team | No | Own branch | All branches | All branches |
| Approve leave | No | Own branch | All | All |
| Approve corrections | No | Own branch | Review only | All |
| Create / edit employees | No | No | No | Yes |
| Record / amend attendance | No | No | All | All |
| Reset another user’s password | No | No | No | Yes |
| Remove / restore employees | No | Own branch, peers and juniors only | Own branch, not directors/CEO | Any branch |
| System settings | No | No | No | Yes |
| Email outbox / audit log | No | No | No | Yes |

> **Important:** the application and the database both enforce these rules. A
> hidden button is not the security boundary; every privileged action is
> re-checked on the server.

---

## 4. Signing in and account security

### Normal sign-in

1. Open https://oslemployees.vercel.app
2. Enter your **Staff ID** (for example `OSL-00001`) **or** your **work email**.
3. Enter your password.
4. Select **Sign in**.

The system sends you to the correct home page for your role:

- Employee → `/employee`
- Branch Manager → `/manager`
- HR Officer / HR Admin / Super Admin → `/hr`

A staff ID lookup is case-insensitive. If the system cannot find an ID, it also
tries to match the name — but using your exact Staff ID or email is fastest.

### First login and temporary passwords

When HR creates an account, the system generates a temporary password and queues
a welcome email. On first sign-in you are required to **change your password**
before you can continue. The temporary password is shown once to the HR user who
created the account, so keep it safe until the employee signs in.

### Changing your password

1. Open **My Profile** from the sidebar.
2. Under **Account security**, choose **Change password**.
3. Enter your current password, then the new password twice.
4. Save.

The change-password screen requires at least **6 characters**. Use a password
that only you know.

### Forgot password

1. On the login page, select **Forgot password?**
2. Enter your work email.
3. Open the reset link sent to your email.
4. Set a new password (the reset screen requires at least **8 characters**).

Password reset is self-service. HR does not need to be involved if you can access
your email. If the email does not arrive, check spam and confirm with HR that
your work email on the employee record is correct.

### Account status

- **Active** accounts can sign in.
- **Inactive** or **terminated** accounts cannot sign in.
- If an account is deactivated while a session is open, the app signs the user
  out at the next session check; the server also bans the login user.
- Suspending an employee is reversible. Permanent deletion removes the employee
  record and the login account.

### Signing out

Use the user menu at the bottom of the sidebar (or the profile menu on mobile)
and select **Sign out**. Always sign out on a shared device.

---

## 5. Employee guide

### 5.1 Your dashboard

The employee dashboard (`/employee`) gives you:

- a greeting and today’s date;
- your schedule and branch;
- a large **Check in** / **Check out** action;
- today’s status and any lateness;
- your recent attendance history;
- shortcuts to leave, corrections, notifications and your profile.

The page updates in real time when your record changes.

### 5.2 Checking in and out

1. Open the dashboard.
2. If your branch requires location, allow location access when the browser asks.
3. Stand at your branch (or inside the branch radius) and select **Check in**.
4. At the end of the day, select **Check out**.

Rules:

- You can only check in once per work date.
- You cannot check in on an approved leave day, a public holiday or a rest day.
- If location is required, a missing or out-of-range location is rejected with a
  message showing how far you are from the branch.
- If location is optional, the check-in is saved even outside the radius, but it
  is flagged so HR can see it.
- A check-in after the grace period is recorded as **late**.
- If you forget to check in or out, submit a correction request rather than
  asking a colleague to clock for you.

> **Note:** There is no “buddy punching”. Self check-in is tied to your own
> signed-in account, and the source is recorded as **Self**.

### 5.3 My Attendance

Open **My Attendance** (`/employee/attendance`) to see:

- a date-range summary of present, late and absent days;
- your attendance history with live status and cutoff status;
- the source of each record and any location flag;
- your correction requests and their decisions;
- **Export CSV** and **Export Excel** buttons for your own records;
- a **Request correction** action.

### 5.4 Requesting a correction

Use a correction when your recorded time is wrong — for example, you forgot to
clock in, or the system recorded the wrong time.

1. Open **My Attendance**.
2. Choose **Request correction**.
3. Select the date.
4. Enter the correct check-in and/or check-out time.
5. Explain the reason.
6. Submit.

Your branch manager or HR reviews it. You receive an in-app notification when it
is approved or rejected. You can cancel a correction while it is still pending.
Approved corrections update the attendance record and the cutoff classification
where applicable.

### 5.5 Leave requests

Open **Leave Requests** (`/employee/leave`) to:

- see your leave balance/summary and previous requests;
- submit a new request;
- cancel a pending request;
- track approval status.

To submit leave:

1. Select **New request**.
2. Choose the leave type (annual, sick, unpaid, compassionate, maternity,
   paternity, study, official duty or other).
3. Choose the start and end dates.
4. Add a reason or supporting note.
5. Submit.

Leave types:

| Type | Effect when approved |
|---|---|
| Annual, sick, unpaid, compassionate, maternity, paternity, study, other | Days are marked **On Leave**. |
| Official duty | Days are marked **Official Duty**. |

Approved leave automatically creates the matching attendance rows for the
working days in the range. If a check-in was already recorded before the leave
was approved, the real check-in is kept and takes priority. Leave requests cannot
overlap an existing pending or approved request.

### 5.6 Notifications

Open **Notifications** (`/notifications`) to see:

- leave decisions;
- correction decisions;
- missed clock-in reminders;
- attendance alerts;
- announcements from leadership.

Unread items are highlighted. You can mark one item as read or **Mark all as
read**. Notifications are grouped by day (Today, Yesterday, earlier).

### 5.7 My Profile

Open **My Profile** (`/profile`) to see:

- your name, role, rank, employment status and staff number;
- your work email, phone, branch, department, team and hire date;
- your work schedule;
- your digital QR badge;
- account security and password change.

You can edit:

- your **display name**;
- your **phone number**;
- your **work/sign-in email**;
- your **profile photo** (avatar).

Changing your email also changes the address you use to sign in, and it updates
your employee record. For security, the system asks for your **current
password** before moving the account to a new email, and the new address must
not already belong to another account. After the change, use the new email the
next time you sign in.

Other fields — staff number, branch, department, team, schedule and employment
details — are maintained by HR. Ask HR if one of them is wrong.

### 5.8 Digital badge and QR

The profile page can show a **Digital Badge** with your QR code. A branch kiosk
can scan it to record your attendance. Treat it like your staff ID: do not share
a screenshot of the QR code with someone else.

### 5.9 Workplace chat

Open **Workplace Chat** (`/chat`) to read announcements and team messages.
Messages show the author’s name, role and avatar. Leadership roles can post
official announcements and restrict visibility (all staff, managers, HR only or
directors). You can delete your own messages; announcements notify the relevant
audience in-app.

### 5.10 Kiosk check-in

If your branch has a shared terminal, you can check in without using your own
phone:

1. The terminal is opened at `/kiosk`.
2. Select the branch (the choice is remembered on that terminal).
3. Scan your QR badge or type your Staff ID.
4. Choose **Check in** or **Check out**.

Kiosk records are saved with the source **Kiosk** and the same lateness and
cutoff rules apply. The kiosk does not require you to sign in, so never leave
your badge unattended.

---

## 6. Branch manager guide

Branch managers see their own branch plus their own personal attendance.

### 6.1 Branch dashboard

Open **Branch Dashboard** (`/manager`) to see:

- today’s branch summary: staff, present, late, absent at cutoff;
- a seven-day present-rate chart;
- today’s team list with search and status filters;
- quick links to leave and corrections.

The dashboard is scoped to the branch(es) the manager is responsible for.

### 6.2 My Team

Open **My Team** (`/manager/team`) to see everyone in your branch with:

- name, staff number, job title, rank and employment status;
- today’s status and cutoff status;
- contact details;
- access to the person’s attendance history.

A manager can review records but cannot create employee accounts, change roles or
change system settings.

### 6.3 Reviewing leave

Open **Leave Requests** (`/manager/leave`):

1. Filter to **Pending**.
2. Open a request to see the employee, leave type, dates, working days and
   reason.
3. Select **Approve** or **Reject**.
4. Add an optional note.
5. Confirm.

The employee is notified immediately. Approved leave creates attendance rows for
the working days in the range.

### 6.4 Reviewing corrections

Open **Corrections** (`/manager/corrections`):

1. Filter to **Pending**.
2. Compare the recorded times with the proposed times and the employee’s reason.
3. Approve or reject, with an optional note.

Approval recalculates the record (present/late/absent and cutoff status) and
notifies the employee.

### 6.5 Handling a missing or wrong record

Branch managers approve correction requests but do not edit attendance times
directly. If a team member forgot to clock in or out:

1. Ask them to submit a correction request from **My Attendance**.
2. Review and approve it under **Corrections**.
3. If they cannot submit it themselves, ask HR to record or amend the attendance
   for that day.

Every approved correction is audited and recalculates the record using the same
rules as a normal check-in.

---

## 7. HR guide

HR users land on the **Cutoff Dashboard** (`/hr`). HR Officers handle the daily
attendance operation, view the employee directory and approve leave. HR Admins
and Super Admins add employee account management, correction approval and system
settings.

### 7.1 Cutoff dashboard

The dashboard shows the official 08:45 snapshot for a selected date:

- total employees, present, late, absent, on leave and other statuses;
- a seven-day on-time trend;
- breakdown by branch;
- the largest branches by scheduled staff;
- report details and a link to **Admin actions**;
- an explanation of how the cutoff works.

Use the date control to review previous days. If a report is missing, HR can
process or regenerate the cutoff for that date (see 7.2).

### 7.2 Attendance records

Open **Attendance** (`/hr/attendance`) to search and manage all records.

**Filters:** date range, branch, status, source, within/outside branch radius,
“absent at cutoff only”, and employee name or staff number.

**Summary cards:** records in view, present, late and absent at cutoff.

**What you can do:**

- inspect each record’s check-in, check-out, live status, cutoff status, source,
  lateness, location and notes;
- open the GPS location on a map where coordinates were captured;
- **Record attendance** for an employee who has no record;
- **Amend** an existing record (times, status, note);
- **Export CSV** or **Export Excel** of the filtered records;
- **Print** a formatted report.

Manual edits are marked with the source **HR**, the person who made the change,
and the reason. They are recorded in the audit log.

**Processing a cutoff:** HR can run the cutoff for a date when needed. The process
is idempotent — running it twice does not duplicate records. It will not classify
anyone as absent before 08:45 unless HR explicitly forces it.

### 7.3 Employees

Open **Employees** (`/hr/employees`) to view the workforce directory. HR Admins
and Super Admins can also create, import, edit and reset accounts; HR Officers
see the directory and can use the removal/restore actions their permissions
allow.

**The directory shows:**

- each employee’s name, staff number, job title, branch, department, rank, role
  and employment status;
- today’s attendance status;
- filters for search, branch, status, rank and role;
- summary cards for in view, active, on leave and inactive/terminated.

**Creating an employee:**

1. Select **Add employee**.
2. Enter full name, work email, phone, branch, department, team, job title,
   schedule, hire date, rank and system role.
3. Save.

The system:

- creates the login account with a generated temporary password;
- creates the employee and profile records;
- requires a password change at first login;
- queues a welcome email with the staff ID/email and temporary password.

The temporary password is displayed to the HR user who created the account.
Share it securely. If the welcome email cannot be sent, the password is still
shown on screen.

**Importing employees:**

Select **Import** and upload the prepared spreadsheet. The importer validates
the rows and reports successes and failures. Imported employees follow the same
account-creation rules.

**Employee detail:** open a row to edit:

- personal details (name, email, phone);
- placement (branch, department, team, job title, schedule, manager);
- access (rank and system role);
- employment (status, category, hire date);
- sign-in account actions.

**Account actions:**

- **Reset password** — generates a new temporary password and requires a change
  at next login.
- **Change role** — only permitted roles are accepted.
- **Activate / deactivate profile** — controls sign-in.
- **Terminate** — sets the employee to terminated, disables sign-in and closes
  pending requests. History is kept.
- **Restore** — reverses a temporary suspension or termination where allowed.

**Removing an employee:**

- **Temporary removal (suspend):** sets the employee to inactive/terminated,
  disables sign-in, keeps all history and can be reversed.
- **Permanent removal (delete):** deletes the employee record and the login
  account. Use this only for genuine mistakes or legal erasure.

Removal permissions:

- Super Admin and HR Admin can remove people in any branch, subject to the
  protected-account rules below.
- CEO and Director rank can remove across the organisation; a Director cannot
  remove the CEO.
- HR Officer can remove people in their own branch, but not Directors or the CEO.
- Branch Manager can remove peers and juniors in their own branch, but not more
  senior staff.
- Nobody can remove their own account.
- Only a Super Admin can remove another Super Admin; only an HR Admin or Super
  Admin can remove an HR Admin.

### 7.4 Leave requests

Open **Leave Requests** (`/hr/leave`) to review all leave across branches.

- Filter by status and branch.
- Review the employee, type, dates, working days and reason.
- Approve or reject with an optional note.
- The employee is notified and approved leave is written into attendance.

HR Officers can approve leave anywhere. Branch Managers can approve only within
their branch scope.

### 7.5 Corrections

Open **Corrections** (`/hr/corrections`) to review correction requests.

- Filter by status.
- Compare recorded and proposed times.
- Approve or reject with an optional note.
- Approval recalculates and writes the attendance record; rejection leaves it
  unchanged.

HR Admins and branch managers (for their own branch) can approve corrections.
Approved corrections are audited.

### 7.6 Settings (HR Admin / Super Admin only)

Open **Settings** (`/hr/settings`). It is a restricted area; non-admins are
redirected. The tabs are:

#### Organisation

- Organisation name
- HR cutoff time (default 08:45)
- Standard start and end time
- Default grace period (minutes)
- Whether location is required organisation-wide

Changing the cutoff affects future cutoff runs; it does not rewrite historical
snapshots.

#### Branches

- Add a branch with name, code, region, address and phone.
- Capture the branch’s GPS coordinates with **Use my current location** or enter
  latitude/longitude manually.
- Set the radius in metres.
- Choose whether location is required for that branch.
- Activate or deactivate a branch.
- Edit any of the above.
- **Delete** a branch that has no employees and no attendance history. Any empty
  departments and teams under it are removed with it. If the branch is in use,
  the system refuses the delete and asks you to deactivate it instead.

Deactivating a branch stops new check-ins being accepted there without deleting
its history. Existing employee records and attendance remain intact. Deleting is
permanent and is audited.

#### Departments

- Create departments under a branch.
- Edit names/codes and active status.

#### Teams

- Create teams under a department.
- Assign a team lead where needed.

#### Schedules

- Create work schedules with a code, start/end time, grace period and working
  days.
- Mark one schedule as the default.
- Deactivate a schedule instead of deleting it when it is still in use.

#### Holidays

- Add public or branch-specific holidays by date.
- Holidays suppress absence and mark the day as **Holiday**.
- A branch-specific holiday applies only to that branch.

#### Alerts (email outbox)

- View every queued email: recipient, subject, category, status, attempts and
  last error.
- Filter by status (queued, sent, failed, skipped) and search.
- **Retry** a failed email or **Retry failed** in bulk.
- **Export CSV** of the outbox.

If no email provider is configured, messages remain in the outbox with status
**skipped** and are not lost.

#### Audit

- View recent administrative activity with actor, action, entity, details and
  time.
- Filter and search to trace changes such as employee edits, leave decisions,
  correction approvals and settings changes.

### 7.7 HR daily checklist

A practical HR routine:

**Before 08:45**

- Check that today is a working day and that any holiday is recorded.
- Confirm schedules and branch geofences are correct for new staff.
- Clear pending leave/correction requests where possible.

**At/after 08:45**

- Open the **Cutoff Dashboard** and confirm the report exists.
- Review absentees and late arrivals.
- Check the **Alerts** tab for failed emails and retry.
- Follow up with branch managers on unexplained absences.

**End of day**

- Review corrections submitted during the day.
- Confirm employees who forgot to check out have submitted corrections.
- Export or print any report needed for management.

---

## 8. Daily operating routine

| Time | Who | Action |
|---|---|---|
| Before shift | Employee | Arrive at branch, enable location if required, check in. |
| Start of day | Branch Manager | Open branch dashboard, watch for missing check-ins. |
| 08:45 | System | Cutoff snapshot runs automatically; alerts are queued. |
| After 08:45 | HR | Review cutoff dashboard, absentees and email outbox. |
| During day | Employee | Check out at end of shift. |
| During day | Manager / HR | Review leave and corrections. |
| End of day | HR | Resolve anomalies, export reports, confirm records. |

The automated cutoff is scheduled for **08:45 Africa/Freetown** every day. On
non-working days it still runs but records rest days/holidays correctly.

---

## 9. Notifications and email

### In-app notifications

Notifications appear in the bell icon and on `/notifications`. They are created
for:

- clock-in and clock-out events to HR and the line manager;
- missed clock-in at cutoff to the employee, HR and the management chain;
- daily digest to HR directors;
- leave and correction decisions;
- announcements posted in workplace chat.

### Email

The system can send email through SMTP or Resend. Emails include:

- welcome messages with temporary passwords;
- immediate clock-in/out alerts (with location where captured);
- missed-clock-in notices;
- daily attendance digests;
- leave and correction outcomes where configured.

Every message is first written to the **email outbox**, then delivered. This
means a temporary email outage does not lose an alert; it can be retried from
**Settings → Alerts**. If no provider is configured, messages stay in the outbox
as **skipped**.

### Who receives what

- **Immediate clock-in/out:** active HR users and the employee’s line manager.
- **Missed clock-in at cutoff:** the employee themselves, HR, and the management
  chain up to a Director/CEO.
- **Daily digest:** HR directors.
- **Leave/correction decisions:** the employee who made the request.

---

## 10. Reports, exports and printing

Available exports:

- **Attendance records** (HR): CSV or Excel of the filtered date range.
- **Employee directory** (HR): CSV.
- **Email outbox** (HR Admin): CSV.
- **Personal attendance** (Employee): CSV or Excel of your own records.
- **Printed reports:** formatted A4 landscape reports from the attendance
  screens, including title, date range and record count.

Exports respect the filters currently applied. Check the date range and branch
filter before sending a report to management.

---

## 11. Data rules, permissions and audit

### Where the rules live

The important rules are enforced in the database, not only in the browser:

- attendance classification and cutoff processing;
- leave and correction approval;
- branch scoping for managers;
- row-level security for profiles, employees, attendance, leave and settings;
- audit logging.

The application server also re-checks the caller for privileged API actions such
as employee creation, password reset, role changes and removal.

### Audit trail

The audit log records administrative actions with:

- who did it;
- what action was taken;
- which record was affected;
- relevant details;
- when it happened.

HR Admins can review it under **Settings → Audit**. Use it to investigate
disputes and confirm who changed a record.

### Data retention and removal

- **Suspension / termination** keeps history and is reversible.
- **Permanent deletion** removes the employee and login account. Attendance
  history linked to that employee is removed with the record, so export anything
  you need first.
- Historical daily reports are snapshots. Deleting an employee does not rewrite
  past snapshots automatically; regenerate a report only when you intend to
  change the official record.

### Privacy

- Staff see only their own attendance, leave and corrections.
- Managers see their branch.
- HR sees the organisation.
- Location is captured only for attendance verification and alerts.
- Do not share temporary passwords, QR badges or exported staff data outside the
  approved audience.

---

## 12. Troubleshooting and FAQ

**“I forgot my password.”**  
Use **Forgot password?** on the login page. If the email does not arrive, ask HR
to confirm your work email or reset the password.

**“I cannot sign in.”**  
Check that you are using your work email or exact Staff ID. If HR has suspended
or terminated the account, sign-in is blocked. Ask HR to confirm your account
status.

**“The system says I am not linked to an active employee record.”**  
Your login exists but your employee record is inactive or missing. Contact HR.

**“Location verification is required.”**  
Allow location access in the browser, stand within the branch radius and try
again. If your branch has no coordinates configured, HR must add them. If you are
genuinely on site but GPS is inaccurate, move near a window or open area and
retry.

**“I checked in but it shows late.”**  
Lateness is calculated from your schedule’s start time plus its grace period.
Check your schedule with HR. If the recorded time is wrong, submit a correction.

**“I forgot to check in/out.”**  
Submit a correction request from **My Attendance**. Do not ask someone else to
clock for you.

**“My leave was approved but I still appear absent.”**  
Approved leave writes attendance for scheduled working days. If the dates or
schedule are wrong, ask HR to check the request and your schedule. A correction
may be needed.

**“The cutoff shows absent but I checked in later.”**  
The 08:45 snapshot is frozen. Your live status may show present/late, but the
official cutoff status stays absent unless a correction is approved.

**“An email was not received.”**  
Ask HR to check **Settings → Alerts** for a failed or skipped message. Also check
spam and confirm the address on your employee record.

**“The dashboard says there is no report for today.”**  
The cutoff may not have run yet, or the date may be in the future. After 08:45,
HR can process the cutoff from the dashboard/admin actions.

**“The total employee count looks wrong.”**  
The HR dashboard uses the live employee directory. Historical reports use the
snapshot taken on that date. Compare the same date and check for inactive or
terminated staff.

**“I need a field changed on my profile.”**  
You can change your display name, phone number, email address and photo under
**My Profile**. A new email requires your current password. Staff number, branch,
department, team, schedule and employment details are HR-managed.

**“How do I change my sign-in email?”**  
Open **My Profile**, update the email field, enter your current password when
prompted and save. Use the new email the next time you sign in. If the address is
already used by another account, the change is rejected.

**“Can I delete a branch?”**  
HR Admins can delete an unused branch from **Settings → Branches**. A branch with
employees or attendance history cannot be deleted; deactivate it instead so the
history stays intact.

---

## 13. Technical and deployment appendix

This section is for the team that operates the system. It can be omitted when
sharing with general staff.

### Stack

- **Frontend/app:** Next.js (App Router) + React + Tailwind + Radix UI
- **Database, auth, realtime:** Supabase (PostgreSQL)
- **Email:** SMTP via Nodemailer, or Resend HTTP API
- **Hosting:** Vercel
- **Tests:** Vitest unit tests plus a throwaway-Postgres migration/DB test harness

### Environments

Required environment variables (server-side secrets must never be exposed to the
browser):

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (browser-safe) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for privileged admin actions |
| `CRON_SECRET` | Bearer secret for the cutoff cron endpoint |
| `EMAIL_FROM` | Sender address (must be verified by the provider) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | SMTP transport |
| `RESEND_API_KEY` | Resend transport |

When neither SMTP nor Resend is configured, the system still queues email in the
outbox but does not deliver it.

### Automated cutoff endpoint

`GET /api/cron/cutoff-report` with header `Authorization: Bearer $CRON_SECRET`.

It:

1. runs the 08:45 cutoff snapshot;
2. queues missed-clock-in alerts for HR and the management chain;
3. notifies absent employees themselves;
4. queues the daily digest;
5. drains queued email.

It is scheduled at `45 8 * * *` in `vercel.json` (08:45 daily). It can also be
scheduled with `pg_cron` or an external scheduler. The endpoint is protected by
`CRON_SECRET`; requests without it receive `401`.

### Database migrations

Migrations live in `supabase/migrations/` and are applied in numeric order.
Never edit an applied migration; add a new one. The workforce schema starts at
`020`; later migrations add alerts, digests, manager reviews, kiosk support,
bulk import, avatars, chat and offboarding. See `README.md` for the full list.

Key database functions:

- `compute_attendance_status` — classifies a day;
- `employee_check_in` / `employee_check_out` — self-service writes;
- `kiosk_record_attendance` — shared terminal writes;
- `process_daily_cutoff` / `regenerate_daily_report` — cutoff snapshots;
- `review_leave_request` / `review_correction_request` — approvals;
- `hr_record_attendance` — manual HR entries;
- `queue_missed_clockin_alerts`, `queue_daily_digest` — alerts;
- `handle_employee_offboarding` — termination side effects.

### Supabase auth configuration

In **Authentication → URL Configuration**, add:

- the production URL;
- `<production-url>/auth/callback`;
- the preview/development URLs used by the team.

Without these, password-reset links cannot complete.

### Deployment checks

Before promoting a build:

1. `npx tsc --noEmit`
2. `npm test`
3. `npm run build`
4. Confirm environment variables are set in Vercel.
5. Confirm the cron secret matches.
6. After deploy, verify `/` redirects to `/login`, `/login` returns 200, and a
   test account can sign in and load its dashboard.
7. Run a cutoff for a test date or verify the next scheduled run in the logs.

### Backups and recovery

- Supabase provides database backups; confirm the retention policy for the plan.
- Export critical attendance periods before permanent employee deletion.
- Email delivery failures are recoverable from the outbox; in-app notifications
  remain in the database.

### Known operational notes

- The app runs on `Africa/Freetown` (UTC+0); wall-clock schedule times are treated
  as UTC instants so calculations are deterministic across browsers.
- Service-role API routes bypass row-level security, so every route must perform
  its own authorization check.
- Deleting or deactivating a branch does not delete its historical attendance.
- The 08:45 snapshot is immutable except through an approved correction or an
  intentional report regeneration.

---

## Quick reference

| Need | Where |
|---|---|
| Clock in/out | `/employee` |
| My attendance / corrections | `/employee/attendance` |
| Leave | `/employee/leave` |
| Profile / password | `/profile` |
| Notifications | `/notifications` |
| Chat | `/chat` |
| Manager dashboard | `/manager` |
| Manager team | `/manager/team` |
| Manager leave / corrections | `/manager/leave`, `/manager/corrections` |
| HR cutoff dashboard | `/hr` |
| HR attendance | `/hr/attendance` |
| HR employees | `/hr/employees` |
| HR leave / corrections | `/hr/leave`, `/hr/corrections` |
| Settings (admin) | `/hr/settings` |
| Kiosk | `/kiosk` |

---

*Prepared for Orange Sierra Leone. For access changes, contact your HR
administrator. For technical support, contact the system owner.*
