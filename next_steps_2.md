# Next Steps 2: role permission changes (D2–D5)

Hand-over for developers. It turns decisions D2–D5 in [decisions.md](decisions.md) into tasks with the agreed details,
the files to change and how to check each one. Everything here was agreed with the product owner on 2026-12-07; if
something is unclear, ask rather than choose.

Read first: [next_steps.md](next_steps.md) Section 3 (how to work in this repo),
[.claude/skills/athleet-backend/SKILL.md](.claude/skills/athleet-backend/SKILL.md) (backend rules) and
[design.md](design.md) (UI rules).

---

## 1. Summary

| Task | Who changes | What they get | Build | Owner | Target date |
|---|---|---|---|---|---|
| **D2** | Manager | Settings: View, all 13 sections read-only | **Done** | | |
| **D5** | Center Manager | Staff: View for their class, list and read-only profile | **Done** | | |
| **D4** | Coach | Reports: View (not staff reports) and Messaging: Manage for their class | **Done** | | |
| **D3** | Coach | Fees: View, students' fee status only | **Later**, with Fees testing | | |

**Order:** D2 any time. D5 before D4: D4 uses Staff: View to tell a Center Manager from a Coach (Section 5).
D3 waits until a payment provider is integrated and Fees is tested (see next_steps.md Phase 6).

**Pull requests:** one PR per task, each to `main`, each with its own migration. Commit author: the team's usual rule
(see the repo owner).

**Prerequisite:** the Cluster Manager change (D1) adds migration `V202612070003__cluster_role_type.sql`. Make sure it
is on `main` before starting, so the migration numbers below don't clash.

---

## 2. Rules that apply to every task

### 2.1 Default roles and existing academies
- New academies get their roles from
  [DefaultRoles.java](backend/athleet-core/src/main/java/com/athleet/core/iam/service/DefaultRoles.java). Change the
  role's permission map there.
- Existing academies are updated by a Flyway migration that follows **"add, never lower"**:
  - Only roles that still have the default name (case-insensitive: `Manager`, `Center Manager`, `Coach`) and are not
    system roles. A renamed role is left alone.
  - If the role lacks the permission, add it. If it has a lower level (`NONE` < `VIEW` < `MANAGE`), raise it.
  - Never lower or remove anything an academy has set.
- Migrations live in `backend/athleet-core/src/main/resources/db/migration/core/`. The core, academy and fees
  folders share **one** version sequence: check all three for the highest version and take the next one
  (format `VyyyyMMddNNNN__description.sql`, e.g. `V202612080001__manager_settings_view.sql`). Never edit a migration
  that has been applied anywhere.
- Example pattern (D2):

  ```sql
  -- Manager gets Settings: View (D2). Add, never lower.
  insert into role_permission (role_id, module, access_level)
  select r.id, 'SETTINGS', 'VIEW' from role r
  where r.system_role = false and lower(r.name) = 'manager' and r.role_type = 'HEAD_OFFICE'
    and not exists (select 1 from role_permission p where p.role_id = r.id and p.module = 'SETTINGS');

  update role_permission set access_level = 'VIEW'
  where module = 'SETTINGS' and access_level = 'NONE'
    and role_id in (select id from role where system_role = false and lower(name) = 'manager' and role_type = 'HEAD_OFFICE');
  ```

  Check the column names against
  [V202612070001__fee_permissions.sql](backend/athleet-core/src/main/resources/db/migration/core/V202612070001__fee_permissions.sql),
  an earlier migration of the same kind.

### 2.2 Access checks
- The backend is the real control. Every service method calls `access.require(orgId, module, level)`; class roles are
  limited to their class through `OrgAccess.scope()` / `requireCenter()`.
- The web hides what a role can't do (`can(module, level)`, `allCenters` from `useOrg()`), but never relies on that.
- Read-only means: no add, edit, delete, save or toggle controls, and the backend refuses changes (403).

### 2.3 Testing (no automated tests yet)
Each PR includes the task's checklist below, ticked, with the roles used. Always also sign in as **Owner** to confirm
nothing changed for head office. Test against a database that has run all migrations, with:
- an existing academy created **before** the migration (to check the migration), and
- a new academy created **after** (to check `DefaultRoles`),
- each with at least two classes, each class with a Center Manager, a Coach, batches and students.

---

## 3. D2 — Manager gets Settings: View

**Done (2026-12-07).** Only Cascade Activities needed code beyond the role and migration: a Manager of the primary
academy sees the lists in the Primary view, without checkboxes or the Cascade button (`CascadeService.options` accepts
View; copying still needs Manage). Checked on a throw-away database schema with academies in their pre-D2 state, a
renamed role, a role already on Manage and a new academy; through the API as Manager and Owner (33 checks); and in the
browser as Manager and Owner.

**Agreed:** Manager sees all 13 Settings sections, read-only. Changing settings stays with Owner and Admin.

### Build
- [x] `DefaultRoles`: add `SETTINGS: VIEW` to `manager`.
- [x] Migration: add / raise `SETTINGS` to `VIEW` for existing Manager roles (Section 2.1).
- [x] Backend: every Settings section's **read** endpoint must accept `SETTINGS: VIEW`. Some already do
  (`AcademySettingsService.view`, `NotificationSettingService.list`, `FeeSettingsService.get`, `TermsService.overview`).
  Check the `get`/list methods of the rest and fix any that need more than View, for example:
  - `AttendanceConfigService.get`, `StudentConfigService.get` (Player Unique ID)
  - `ActivityCategoryService`, `CascadeService`, `CompetitionMasterService`, `RatingSetupService`
  - `OrganizationService` (branding, social handles, mobile apps, dashboard configuration)
  All **update** methods stay `SETTINGS: MANAGE`.
- [x] Web: [SettingsPage.tsx](web/src/pages/SettingsPage.tsx) computes `manage = can('SETTINGS', 'MANAGE')`. Check that
  each of the 13 sections (components under `web/src/pages/settings/` and `web/src/pages/drills/CascadeSettings.tsx`)
  hides or disables every save, add, edit, delete, toggle and publish control when `manage` is false.
  The Settings gear in the top bar (`Shell.tsx`) already appears for anyone with Settings access.

### Check (sign in as Manager, then Owner)
- [x] Settings gear shows; all 13 sections open: Branding Preference, Player Unique ID, Attendance Configuration,
  Notifications, Fee Settings, Activity Categories, Cascade Activities, Competition / Rank Master, Student Rating
  Categories, Mobile Apps, Social Media Handles, Terms & Conditions, Dashboard Configuration.
- [x] Each section shows its current values and has no working save / add / edit / delete / toggle / publish control.
- [x] Changing a setting through the API as Manager returns 403.
- [x] Owner and Admin can still change every section.
- [x] Existing academy: Manager gained Settings: View; a Manager role an academy had renamed is unchanged; a role
  that already had Settings: Manage still has Manage.

---

## 4. D5 — Center Manager gets Staff: View for their class

**Done (2026-12-07).** The Staff page had no details view, so clicking a name now opens a read-only one. User Login
Status also lists the class's Cluster Managers, to match the Staff list (agreed while building). Two effects of the
shared rule: a Cluster Manager sees others who share a class, and head office filtering by a class sees its Cluster
Managers. Checked on a throw-away database schema (pre-D5 academy, renamed role, role already on Manage, new academy),
through the API as Owner, Center Manager, Cluster Manager and Coach (24 checks), and in the browser as Center Manager
and Owner.

**Agreed:**
- "Their class" means staff whose class role is at that class, **plus** Cluster Managers whose assigned classes
  include it. Head-office staff are not listed.
- The Center Manager sees the staff list and each person's full profile, **read-only**: no add, edit, deactivate or
  invite.

### Build
- [x] `DefaultRoles`: add `STAFF: VIEW` to `centerManager`. (`clusterManager` copies `centerManager` and already has
  Staff: View, so it is unchanged.)
- [x] Migration: add / raise `STAFF` to `VIEW` for existing Center Manager roles (Section 2.1).
- [x] Backend: the staff search in
  [StaffQueryRepository.java](backend/athleet-core/src/main/java/com/athleet/core/iam/repository/StaffQueryRepository.java)
  limits a class role with `m.centerId in :centerIds`, which leaves out Cluster Managers. Extend it so a scoped caller
  also sees CLUSTER memberships whose classes (table `membership_center`) include one of the caller's classes, and
  never HEAD_OFFICE memberships. `StaffService.get` must apply the same rule (404 for anyone outside it).
- [x] Web: [StaffPage.tsx](web/src/pages/StaffPage.tsx) already hides add / edit / deregister without
  `can('STAFF', 'MANAGE')`. Check the staff details view the same way, and that the class filter only offers the
  Center Manager's own class.

### Check (sign in as Center Manager of class A, then Owner)
- [x] Staff appears in the sidebar; the list shows class A's Center Manager(s), Coaches and other class roles, and any
  Cluster Manager assigned to class A.
- [x] Not listed: staff of class B only, a Cluster Manager without class A, head-office staff (Owner, Admin, Manager).
- [x] A staff profile opens read-only; no add, edit, deactivate or invite controls anywhere.
- [x] Opening a class-B staff member by id (API or URL) returns not found.
- [x] Owner still sees and manages all staff.
- [x] Existing academy: Center Manager roles gained Staff: View.

---

## 5. D4 — Coach gets Reports: View and Messaging: Manage for their class

**Done (2026-12-07).** Messaging needed no code beyond the role and migration. Checked on a throw-away database schema
(pre-D4 academy, renamed role, role with lower values, new academy), through the API as Owner, Cluster Manager, Center
Manager and Coaches, and in the browser as Coach and Center Manager. Existing behaviour, left as it was: a message to
individual students or staff shows in Communication History only to its sender and to head office, not to the class's
Center Manager.

Build after D5: the report rules below use Staff: View, which Center Managers only have once D5 is in.

**Agreed:**
- **Messaging:** a Coach messages like a Center Manager: their whole class, any batch in it, or individual students
  and staff of the class. Never the whole academy (already refused for class roles). Messages are only logged until
  email / SMS is wired (deferred with Fees).
- **Reports:** every report limited to their class, except staff reports:
  - **In/Out** (staff punches) now needs **Attendance and Staff: View**, so Coaches don't see it; Center Managers keep
    it through D5.
  - **User Login Status:** Coaches see students only (the staff part already needs Staff: View).
  - **Communication History:** a Coach sees **only the messages they sent**; Center Managers still see every message
    for their class.
  - **Batch Allocation:** Coaches **do** see it for their class: it now needs Student: View instead of Classes.

### Build
- [x] `DefaultRoles`: add `REPORTS: VIEW` and `MESSAGING: MANAGE` to `coach`.
- [x] Migration: add / raise both for existing Coach roles (Section 2.1; Coach is a `CENTER` role named `coach`).
- [x] Report rules, backend:
  - [ReportType.java](backend/athleet-academy/src/main/java/com/athleet/academy/report/domain/ReportType.java):
    a report's modules today mean "any of" (`AdminReportService.prepare`). In/Out needs "all of" Attendance and
    Staff: add that without changing User Login Status, which stays "any of" Student, Staff.
  - `BATCH_ALLOCATION`: required module Student instead of Classes (Center).
  - `AdminReportService.options`: the In/Out Staff filter list (`staffOptions`) should follow the same
    Attendance-and-Staff rule.
  - Communication History,
    [AdminReportQueries.java](backend/athleet-academy/src/main/java/com/athleet/academy/report/repository/AdminReportQueries.java)
    (`COMMUNICATION_FROM`): a caller **without Staff: View** sees only rows where `m.sender_user_id = :viewerId`;
    callers with it keep today's rule. Pass the flag through `AdminReportQueries.Query` as `seesStaff` already is.
- [x] Report rules, web: [catalog.ts](web/src/pages/reports/catalog.ts) decides which report tiles show
  (`modules`, "any of"). Match the backend: In/Out needs both Attendance and Staff; Batch Allocation needs Student.
- [x] Messaging: check the New Message wizard ([MessagingPage.tsx](web/src/pages/MessagingPage.tsx)) as a Coach: the
  class / batch / people pickers list only their class, and the Academy option is hidden. The pickers' own endpoints
  must not need Staff or Classes access the Coach lacks (compare `GET /attendance/staff/people`, added so Center
  Managers can pick staff without Staff access).
- [x] Messaging list: a Coach sees messages for their class and their own, like a Center Manager
  (`MessageCampaignRepository.findVisibleToCenters`).

### Check (sign in as Coach of class A, then Center Manager of class A, then Owner)
Coach:
- [x] Reports shows: Deregistered Student, User Login Status (students only), Kit Size, Communication History,
  Batch Allocation, Attendance Tracker, Student Tags, Activity Status, Assessment Reports, all limited to class A.
- [x] Reports hides In/Out; opening it by URL / API is refused.
- [x] Communication History lists only messages this Coach sent.
- [x] Messaging: can send to class A, a batch of class A, and individual students / staff of class A; can't choose
  Academy; sending to class B or a class-B batch / student is refused.
Center Manager:
- [x] Still sees In/Out for class A, and every Communication History message for class A.
Owner:
- [x] Unchanged: all reports, all messages, Academy option available.
Migration:
- [x] Existing academy: Coach roles gained Reports: View and Messaging: Manage; a Coach role already set higher is
  unchanged.

---

## 6. D3 — Coach gets Fees: View (later)

**Not now.** Build and test with Phase 6 Fees testing, after a payment provider is integrated.

**Agreed:** a Coach sees **only their students' fee status**: per student, paid / due / overdue and the amounts, for
their class. No payments list, cheque tracker, write-offs, fee plans or fee reports, and no actions.

Notes for when it is picked up:
- Existing academies' Coach roles already got Fees: View from `V202612070001__fee_permissions.sql`; new academies'
  Coach roles have no Fees access. Add `FEES: VIEW` to `coach` in `DefaultRoles`. A migration is only needed for
  Coach roles that lack it.
- Fees: View today opens every Fees screen read-only. Limiting a Coach to the status view needs a rule to tell a
  Coach from a Center Manager (both are class roles). Agree that rule with the product owner before building.
- Fee lists and reports are already limited to the user's class.

---

## 7. When a task is done
- Tick it here and set its decision's status to **Done** in [decisions.md](decisions.md), in the same PR.
- Update the role notes in `.claude/skills/athleet-backend/SKILL.md` if the rules for a role changed.
