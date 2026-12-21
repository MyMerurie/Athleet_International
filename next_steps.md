# Next Steps

A handover guide for anyone continuing work on Athleet. It explains where the project stands, how to set it up and
work in it, and what to build next, in order.

**Goal:** rebuild the Acadware admin (https://acadware.net/aw-admin) like-for-like (same screens, fields and wording),
then add Athleet-specific features. The parity checklist is [docs/acadware-feature-inventory.md](docs/acadware-feature-inventory.md).
**Fees are built last** (see Phase 6).

---

## 1. Where things stand (as of 2026-12-07)

Done on `main` (see Section 5 for what is not committed yet):

| Area | What exists |
|---|---|
| Auth | Login (email or mobile + password), invite → set password, forgot/reset password, JWT access token in memory, rotating HttpOnly refresh cookie with reuse detection, rate limiting, audit log |
| Tenancy | Organizations (primary + affiliated academies), org selector, Primary / Academy Admin views |
| Access | Roles (Head Office / Class types) with a per-module permission matrix (`AppModule` × `AccessLevel`), center-scoped roles |
| Staff | List, invite, edit, role assignment |
| Classes | Centers ("Class", label configurable), batches with training days, timings, coaches and capacity |
| Students | Active / Submitted / Inactive tabs, bulk actions (deactivate, activate, deregister) on selected rows, CSV import, add/edit (3 steps: details, up to 3 secondary contacts, address & health incl. kit size), change batches, approve self-registrations, deregister; auto student number. **Profile page** (`/org/:orgId/students/:studentId`, opened from the name or the row menu "Profile"): Details, Contacts, Training (days from the batch slots), Attendance (month view), Injuries and History tabs, plus tag chips. Row menu: Profile, Edit, Batches, Transfer Student (to another academy of the group), Deregistration, Attendance, Tag Student, Injury Log, Student History and ID Card all work |
| Dashboard | General (Headcount, Utilization) and Attendance (Live, Tracker) tabs. The Performance tab is built in Phase 5C (below) |
| Settings | Branding Preference (center label, currency, date format), Attendance Configuration and Player Unique ID Auto-generation (switch, prefix, "apply to students without one"), Notifications, Activity Categories and Cascade Activities (Phase 5D). Other Acadware settings sections are not built yet |
| Web admin | React screens for all of the above, plus the Attendance page (mark students, approvals, staff in/out) and a My attendance punch dialog in the top bar; other sidebar items open a "Coming soon" page (`/org/:orgId/soon/:module`) |

Attendance (Phase 1: backend smoke-tested through the API, screens built and checked in the browser):

| Area | What exists |
|---|---|
| Permissions | `ATTENDANCE` (view / mark) and `ATTENDANCE_APPROVAL` (approve, reject, reopen, correct punches) modules in the Roles matrix; default roles and a backfill migration for existing ones |
| Student attendance | Per batch and date, approval workflow DRAFT → SUBMITTED → APPROVED / REJECTED → RESUBMITTED, Present / Absent marks, roster merge, optimistic locking, date window and training-day checks. Approval publishes `AttendanceSessionApproved` (no alerts sent yet) |
| Staff attendance | Self punch in/out (web or Staff app, `clientId` makes retries safe), selfie, tasks on out, geofence distance recorded and flagged (never blocks), supervisor add / correct with a reason |
| Configuration | Attendance Configuration per organization: mandatory selfie, tasks with out punch, device info in reports, backdate / forward-date window |
| Reports (API) | Live attendance (per academy or class), tracker grid (staff or students, max 31 days), one student's month |
| File storage | Core `FileStorage` (local disk in dev, S3 later), validated and re-encoded uploads (EXIF stripped), short-lived signed download links. Whoever may create the record may upload its file (post picture: Posts manage; receipt: Expense manage; drill picture: head office with Coaching Drills manage), including head office of the primary academy inside an affiliate; a selfie needs the person's own staff membership there |

Known gaps in the screens: the selfie is a plain file input (the mobile apps do the real camera capture). "Add shift" and
the In/Out staff filter use an attendance-scoped staff list (`GET /attendance/staff/people`, Attendance: view), so a
Center Manager can pick the staff of their own class without Staff access.

Notes on what "done" means here:
- **Batches** moves a student between classes and batches *inside one academy*. **Transfer Student** moves them to another
  academy of the same group (primary + its affiliates; Acadware's `TransferPlayer`), see Phase 2B. Past attendance stays with the
  academy where it was recorded, and a linked app login's membership is not moved.
- Unique ID auto-generation (prefix + student number) is a per-academy setting; with it on, the Unique ID is not editable.
- Email/SMS: only `log` and `none` message senders exist (`athleet.messaging.provider`), so nothing is actually sent.

Phase 5 has started (3 Dec 2026):

| Area | What exists |
|---|---|
| Assessment | Sidebar item and landing page (two cards and the list of assessments); test bank (list, status filter, search, add / edit / delete, optional sample fitness test) and each test's parameters (area filter, numeric or dropdown, unit, comment rule, "better when", reorder); assessments (dates, tests, batches, assessors) with progress per batch; score sheet per batch (draft, complete, reopen, CSV import); Performance tab on the student profile; Reports / Leaderboards (summary per assessment, score report, leaderboards, norms with grades 1-5, CSV export) |
| Dashboard → Performance | Assessments completed, students assessed, coverage, average grade by area, top 5 students, completion by class and the leaderboards added to the home page |
| Coaching Drills | Drill library (category tree filter, status, search, cards), drill page with up to 6 pictures and a video link, add / edit / delete. Settings → Activity Categories (tree, scope, Active switch) and, in the Primary view, Cascade Activities (copy drills, categories or assessment tests to affiliates). Lesson Plans tab (Phase 5E): plans built from drills with minutes and notes, reordering, copy, publish and a printable view |
| Competitions and ratings | Settings → Competition / Rank Master (levels and ranks with points, per sport) and Student Rating Categories (categories and the 5 star labels); Competitions and Rating tabs on the student profile; Rate Student in the Students row menu |
| Reports | Launcher (Student, Attendance and Performance cards); nine reports with search, filters, totals and CSV export, including Attendance Tracker with a column per date and User Login Status; reports without data behind them show "Coming soon" |
| Remaining settings | Settings → Branding Preference (also colours and font, with preview and reset), Mobile Apps, Social Media Handles (fields on the student dialog and profile), Terms & Conditions (draft, publish, version history, acceptances) and Dashboard Configuration (Phase 5H) |
| Sidebar | Collapsed to icons by default on desktop; hovering expands it over the page with the page blurred; a button beside the ATHLEET name pins it open. Phones keep the menu drawer |

Phase 6 (Fees) is built but **not tested** (3 Dec 2026; testing waits for a payment provider, see Phase 6 in Section 4):

| Area | What exists |
|---|---|
| Module | New `athleet-fees` backend module (migration `fees/V202612070002__fees_init.sql`), `FEES` permission in the Roles matrix with a backfill (`core/V202612070001__fee_permissions.sql`), Fees sidebar item and page |
| Settings | Settings → Fee Settings: online payments switch, partial payments, tax (name, %, inclusive, GSTIN), invoice / receipt prefixes, revenue share % |
| Billing | Fee plans (billing cycle, amount, sessions, tax), assigning a plan to a student (EMI installments, override amount, discount, session packs with "consume sessions"), invoices and sales orders, extend due date, exemption, write-off and revert, cancel |
| Payments | Manual payments (partial allowed, idempotent), online order + verify, Razorpay webhook (`/api/v1/webhooks/razorpay`), receipts; cheque tracker (deposit, clear, bounce, cancel) |
| Reports | Fee summary and CSV export |

Not done yet: everything listed in Section 4, plus the items in Section 5.

---

## 2. Getting set up

Follow **Run locally** in the [README](README.md). In short:

1. Install JDK 17, Maven 3.9+, Node 20+, PostgreSQL 16.
2. Create a database, then copy `backend/.env.example` to `backend/.env` and fill it in. `.env` is git-ignored;
   **never commit real secrets.** Set `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` for the first start only.
3. Backend: `cd backend && mvn clean package`, then run `athleet-app/target/athleet-app-0.0.1-SNAPSHOT.jar`.
   Swagger UI: http://localhost:8080/swagger-ui.html (dev profile).
4. Web: `cd web && npm install && npm run dev` → http://localhost:5173.

Gotchas:
- Maven must run on **JDK 17 or newer**. `java -version` can say 17 while Maven still uses another JDK, because Maven
  reads `JAVA_HOME`. Check with `mvn -v`. The build stops with "Athleet needs JDK 17 or newer" if the JDK is older; set
  `JAVA_HOME` to a JDK 17 folder (PowerShell: `$env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-17...'`).
- In the `dev` profile, invite and reset links are written to the backend log instead of being emailed.
- Stop the running backend before rebuilding on Windows, or the jar stays locked.
- If the build fails with "bad class file ... class file has wrong version 65.0, should be 61.0", an IDE Java extension
  compiled `target/classes` with a newer JDK. Delete `athleet-core/target/classes` and `athleet-academy/target/classes`
  and build again on JDK 17.
- File uploads (attendance selfies) need `STORAGE_URL_SECRET` in `backend/.env` (at least 32 random characters). The
  `dev` profile uses local storage and the app will not start without it. Uploaded files go to `~/.athleet/files`
  unless `STORAGE_LOCAL_ROOT` is set. Without the `dev` profile, storage is off and uploads are refused.

---

## 3. How to work in this repo

### Read first
- [.claude/skills/athleet-backend/SKILL.md](.claude/skills/athleet-backend/SKILL.md): backend architecture, hard rules,
  security, patterns and the "When adding a feature" checklist. Follow it.
- [docs/acadware-feature-inventory.md](docs/acadware-feature-inventory.md): what each Acadware screen contains.

### Branching and merging
1. Branch from an up-to-date `main`: `git checkout main && git pull && git checkout -b feature/<module-name>`.
2. Keep one module (or one coherent change) per branch.
3. Push and open a pull request into `main`. Merge after it builds and has been checked in the browser.

### Adding a module (backend + web)
Use the existing **student** and **center** packages as templates:

1. **Migration**: add `backend/athleet-academy/src/main/resources/db/migration/academy/V<yyyyMMdd><nnnn>__<name>.sql`.
   Never edit a migration that is already on `main`; add a new one. JPA runs with `ddl-auto=validate`, so entity and
   schema must match.
2. **Package layout**: `domain/` (entities, enums), `repository/`, `dto/` (records), `service/`, `web/` (controller).
3. **Access control**: every service method starts with `accessService.require(orgId, AppModule.X, AccessLevel.Y)` and
   every query is filtered by `orgId` (and by `centerId` for center-scoped roles). Records outside the caller's scope
   return **404**, not 403.
4. **Controllers return DTOs only**, never entities. Validate input with Bean Validation.
5. **Web**: add API types in `web/src/api/types.ts`, a page under `web/src/pages/`, a route in `web/src/App.tsx`, and
   switch the sidebar item in `Shell.tsx` from the "Coming soon" route to the new page.
6. Check it in the browser as both an org admin and a center-scoped user (e.g. a coach).

### Security rules (non-negotiable)
- No secrets in code or Git; read them from environment variables.
- Never log personal data (names, emails, phone numbers) or tokens.
- Parameterised queries only; escape `LIKE` input with `Text.likePattern()`.
- Run `npm audit` after adding front-end packages and keep it at 0 vulnerabilities.
- When looking at the live Acadware site for reference, capture **structure only**, never student or staff personal data.

---

## 4. Roadmap (build in this order)

Each item maps to an `AppModule` value and to a section of the inventory. "Done when" is the acceptance bar.

### Phase 1 — Attendance (highest value)
- [x] **Staff attendance** (API): in/out punches with optional selfie and device ID; backdate/forward-date rule.
- [x] **Student attendance** (API): mark per batch session, with approval.
- [x] **Attendance Configuration** settings (API, inventory §10).
- [x] **Live Attendance and Attendance Tracker** (API).
- [x] **Screens**: Attendance page (mark students, approvals, staff in/out), My attendance (punch with selfie),
  Dashboard → Attendance tab (Live + Tracker), Settings → Attendance Configuration form, student row action "Attendance".
- Done when: a coach can mark a batch, an admin sees it on the dashboard and tracker, and config rules are enforced server-side.
- Known limits: the time zone is fixed to Asia/Kolkata (add `organization.timezone` for other regions), the
  configuration is per organization (affiliates do not inherit it), and absence alerts are not sent yet (hook:
  `AttendanceSessionApproved` event).

### Phase 2 — Student profile completion (inventory §11.2) — built and tested; 2C and the hardening pass are not committed yet
- Student profile page (opens from a row): details, secondary contacts, kit size, training days, history.
- Remaining Add Student steps (parent/secondary contacts, kit size).
- Row actions: ID Card, Tag Student, Injury Log, Student History (Attendance arrives with Phase 1). Replace the current
  "Transfer Student" (which duplicates Batches) with a real transfer **between academies**, keeping a transfer history.
- Bulk import (CSV) and bulk actions (deactivate/deregister) on selected rows.
- Player Unique ID auto-generation setting (prefix + system ID).

Built in three sub-phases, one at a time (each: build, API check, browser check, tick here, pause for a go-ahead).
Rules for all of them: **minimal UI** (reuse profile tabs, MUI dialogs/tables, the row menu; no new pages, no new npm
packages); one new Flyway migration per sub-phase; the layouts are our own because Acadware's were not captured.

**2.0 — Profile basics (done)**
- [x] Student profile page from the row (name link + "Profile"): Details, Contacts, Training days, Attendance tabs;
  `GET /students/{id}/profile`.
- [x] Add Student step 2: up to 3 secondary contacts; kit size (YS, YM, YL, S, M, L, XL, XXL; assumed list).

**2A — Student records (done, checked via API and browser as owner, center manager and coach)**
- [x] Migration `V202611250002__student_records.sql`: `student_tag`, `student_injury`, `student_history` (history
  backfilled with REGISTERED / DEREGISTERED for existing students).
- [x] **Tag Student**: `PUT /students/{id}/tags` (STUDENT MANAGE; max 10, 1-30 chars, case-insensitive duplicates
  dropped); tag chips on the profile + one small dialog (comma-separated field); row menu item.
- [x] **Injury Log**: `/students/{id}/injuries` CRUD (view = STUDENT VIEW, write = STUDENT MANAGE, so coaches read
  only; no writes for deregistered students); Injuries tab (table + one dialog); row menu item opens the tab.
- [x] **Student History**: events REGISTERED, APPROVED, PLACEMENT_CHANGED, TRANSFERRED, DEACTIVATED, REACTIVATED,
  DEREGISTERED with name snapshots and actor; `GET /students/{id}/history`; History tab (read-only table); row menu item
  opens the tab. All events are written: registered, approved, placement changed, deregistered, transferred (2B),
  deactivated / reactivated (2C).
- Notes: profile tabs are deep-linkable with `?tab=injuries` / `?tab=history`. Health data (injuries) is audited
  without details. The Students list page loads class options even for users without class access, so a coach sees
  one 403 in the console there (pre-existing, harmless).

**2B — Identity and transfer (done, checked via API and browser; actual printing of the ID card was not tried)**
- [x] Migration `V202611250003__student_config.sql`.
- [x] **Player Unique ID auto-generation**: `student_config` per organization (switch + prefix);
  `GET/PUT /orgs/{orgId}/student-config` (GET = any staff, PUT = SETTINGS MANAGE); `create` sets prefix + student number
  and ignores a typed value, `update` keeps the stored one; a Unique ID is unique per academy (case-insensitive, 409);
  `POST .../student-config/apply` fills students without one (skips values already taken); Settings section and a
  disabled Unique ID field in the student dialog.
- [x] **ID Card**: one dialog (row menu "ID Card" + profile button) with a print stylesheet; web only; initials instead of
  a photo (no student photos yet); emergency contact = first secondary contact, else the student's mobile.
- [x] **Transfer between academies** (replaces the old "Transfer Student" menu item that duplicated Batches):
  `GET .../students/transfer-targets` (other academies of the group where the caller has Student manage, with their
  active classes and batches), `POST .../students/{id}/transfer` (Student manage in both academies, ACTIVE students
  only; email and Unique ID must be free in the target; contacts, tags and injuries move along; one TRANSFERRED history
  row = the transfer history; audit TRANSFER_OUT / TRANSFER_IN). One three-select dialog on the Students row menu.
- Fixed on the way: the attendance session screen resolved students by academy, so a transferred student vanished from
  past sessions; it now resolves by the session's own marks.
- Known limits: past attendance stays with the old academy (the new academy's attendance history for that student starts
  empty); a linked app login's membership is not moved; transfer is offered from the Students row menu only (not from
  the profile page).

**2C — Bulk import and bulk actions (done, checked via API and browser; checked as owner, center manager and coach)**
- [x] Migration `V202611250004__student_inactive.sql` (adds `INACTIVE` to the student status check).
- [x] **Bulk actions**: `POST .../students/bulk` with DEACTIVATE (Active to Inactive), ACTIVATE (Inactive to Active) or
  DEREGISTER (Active, Inactive or Submitted; reason of at least 3 characters); 1-100 ids; Student manage; all-or-nothing:
  an id that does not exist or is outside the caller's class gives 404 and nothing changes, a student in the wrong
  status gives 422 `WRONG_STATE` (the message names nobody). Each student gets a DEACTIVATED / REACTIVATED /
  DEREGISTERED history row and an audit record without the reason. Inactive students leave batch rosters, attendance
  sessions and headcounts (those only count Active), cannot be transferred, and are not shown in the attendance
  Tracker (which offers Active and Deregistered only). UI: "Inactive (n)" tab, checkbox column with select-all (Active
  and Inactive tabs only), one "Bulk action" dialog. Bulk *delete* is not built (it goes through the Request flow in
  Phase 4).
- [x] **Bulk import (CSV)**: `GET .../students/import/template` (header row only, UTF-8 with BOM) and
  `POST .../students/import?dryRun=true|false` (multipart, Student manage). Limits: `.csv` only, 1 MB, 500 students,
  UTF-8, no new dependency (own strict RFC 4180 reader). 26 columns, all required in the header, any order: Class,
  Batch (several separated by `;`), First Name, Last Name, Email, Gender, Date of Birth (`YYYY-MM-DD` or
  `DD/MM/YYYY`), Country Code (defaults to +91 when a mobile is given), Mobile, Unique ID, Blood Group, Kit Size,
  Country, State, City, Address, Pin Code, School Name, School Address, Grade, Dominant Side, Medical Condition,
  Contact 1 Name / Relationship / Mobile / Email. Same validation as the Add Student form; classes and batches are
  matched by name inside the caller's class; duplicate emails and Unique IDs are checked in the file and the academy
  (one database query per file, not per row; problems come back in file order). A quoted value must be followed by a
  comma or line break.
  When Unique ID auto-generation is on, the Unique ID column is ignored. A check (dry run) returns up to 200 problems as
  row, column and message (never the row's data); a real import only runs when there are none, inserts everything in
  one transaction and writes REGISTERED history. One import dialog: template download, "Check file", problem table,
  "Import N students".
- Known limits: first names (and contact names) must be letters only, as in the Add Student form, so a name like
  "Rahul2" is reported; import creates new students only (no updating); Contact 2 and 3 are not in the template (add
  them in the student dialog); the browser pane used for checks cannot open a file chooser, so the file input was filled
  by a script (the same network calls as a real choice).

**Phase 2 testing and hardening (25 Nov 2026)**
- [x] **End-to-end run**: automated API run of all Phase 2 flows (profile and contacts, tags / injuries / history, Unique
  ID, transfer there and back, bulk actions, CSV import, attendance regression): 106 checked steps, all passing, plus a UI
  pass as owner and coach. The runner script lives outside the repo for now (see Section 5).
- [x] **Bug fixed**: a student deactivated or deregistered while an attendance draft was open stayed on the list as an
  unmarked row and blocked Submit; `SessionAttendanceService` now drops unmarked rows of students who are no longer on
  the roster. A student who already has a mark stays in that session (it is that day's record).
- [x] **Small fixes**: the import button read "Import  students" before a file was checked; a CSV value with text after
  the closing quote is now rejected; a contact mobile without a country code gets +91; attendance names are sorted with a
  fixed locale.
- [x] **Performance**: the import asks the database once for the file's e-mails and Unique IDs (not once per row) and
  creates students through `StudentService.register` without per-row re-checks (a 500-student file: check 0.05 s,
  import about 4 s); update / change-batches reuse one class and batch name lookup.
- [x] **Security review of the Phase 2 code**: every request body is validated, access is checked first and out-of-scope
  records give 404, the import checks extension, type and size before reading, audit records carry no personal details
  (no reasons, no injury or contact data), the web token stays in memory. No new findings beyond the two items below.
- Not done (decide later): unique indexes in the database for e-mail and Unique ID per academy, not counting deregistered
  students (today only the services check, so two simultaneous requests could both pass; check existing data for
  duplicates first). Neutralising spreadsheet formulas (`=`, `+`, `-`, `@`) is done in the CSV exports (5C and 5G).
- [x] **Tester document**: `docs/test-plans/phase-2-student-profile-smoke-test-cases.pdf` (24 pages: 98 detailed cases,
  7 end-to-end flows, 15 optional API checks, rules map, sign-off sheet). Phase 1's is `phase-1-attendance-smoke-test-cases.pdf`
  in the same folder.

### Phase 3 — Communication
- **Posts** (inventory §8, §11.7): create/edit/delete, media, audience, RSVP attendees.
- **Messaging** (§11.6): inbox and New Message wizard (Academy / Class / Batch / Student-Staff → template → channel).
  Requires a real `MessageSender` implementation (email first; SMS/WhatsApp/push later). Provider keys come from env vars.
- **Notification settings** (§10): the 13 toggles with message text.
- [x] **Tester document**: `docs/test-plans/phase-3-communication-smoke-test-cases.pdf` (19 pages: 65 detailed cases,
  6 end-to-end flows, 14 optional API checks, rules map, sign-off sheet).

### Phase 4 — Requests and Expenses
- **Expense** (§7): staff claims, tiles (pending/approved/rejected and amounts), filters.
- **Request** (§6): delete requests and expense approvals (approve/reject).

### Phase 5 — Performance
Built in eight sub-phases, one at a time (each: build, API check, browser check, tick here, pause for a go-ahead).
The designs received are tagged to their sub-phase in `docs/designs/phase-5/` (kept out of Git); screens without a
design follow the current design system.

- [x] **5A — Assessment test bank and parameters** (§9, "Create/View Test"). Migration
  `V202612030002__assessment_test_bank.sql`; endpoints under `/orgs/{orgId}/assessment` (`tests`, `tests/{id}/parameters`,
  `parameters/order`, `areas`, `tests/sample`). Viewing needs Assessment view; changing needs Assessment manage **and** a
  head-office role (class roles read only). Test names are unique per academy, parameter names per test. A numeric
  parameter needs a unit; a dropdown needs 2-20 different options. Areas are typed freely; one that differs only in
  case from an area already used in the academy takes that spelling. Checked through the API as Owner, Cluster Manager,
  Center Manager and Coach (88 checks) and in the browser as Owner and Coach.
- [x] **5B — Assessments and score entry**. Migration `V202612030003__assessments.sql`; endpoints under
  `/orgs/{orgId}/assessments` (`options`, `{id}`, `{id}/batches/{batchId}` with `scores`, `complete`, `reopen`,
  `import`, `import/template`) and `/orgs/{orgId}/students/{studentId}/assessments`. Rules:
  - Head office creates and changes any assessment. Class roles with Assessment manage create assessments for their own
    batches and can change those; academy-wide ones are read only for them. They score only their own class.
  - A batch's sheet is Draft until Completed; only head office reopens it, with a reason. Only completed sheets show in
    a student's results. Mandatory comments are required at completion, not on a draft.
  - The assessment date lies inside the assessment's range and not in the future. A student in two batches of one
    assessment is scored in one of them.
  - Once in use: a test used by an assessment cannot be deleted; a scored parameter cannot be deleted or change type,
    and an option someone was given cannot be removed or renamed.
  - Frequency offers "One Time" only (other values not captured).
  - Checked through the API as Owner, Cluster Manager, Center Manager and Coach (113 checks) and in the browser as Owner
    and Coach.
- [x] **5C — Reports / Leaderboards and Dashboard → Performance tab** (summary screen from the received design; the rest
  our own layouts). Migration `V202612030004__assessment_norms.sql`; endpoints under `/orgs/{orgId}/assessment`
  (`reports`, `reports/{id}` with `export`, `home` and `norms`, `leaderboard`, `leaderboard/overall`,
  `parameters/{id}/norms`) and `/orgs/{orgId}/dashboard/performance`. Reached from the card on the Assessment page and
  shown under Reports in the sidebar. Rules:
  - Only completed score sheets count. Class roles see their own class only.
  - **Norms** belong to a parameter (numeric and ranked only) and apply in every assessment measuring it. Head office
    changes them. Each band is a gender (or all) and an age range with the result needed for grades 2-5; short of grade 2
    is grade 1. A band for the gender wins over a band for all; age is the age on the assessment date. A parameter with
    norms cannot change type or which result is better.
  - **Overall score** (our own definition): each numeric ranked result becomes a 0-100 percentile within the group shown
    (100 if alone), then averaged per student; the screen shows how many parameters each student has.
  - **Add Leaderboard to Home Page** puts the assessment's top 5 on Dashboard → Performance (not limited by the period)
    and is stored for the future apps. Whoever may change the assessment may set it.
  - Dashboard → Performance needs Dashboard and Assessment view. "By area" shows the average **grade**, so it needs
    norms (raw results have different units).
  - CSV exports guard against spreadsheet formulas.
  - Checked through the API as Owner, Cluster Manager, Center Manager and Coach, with rankings compared to hand
    calculations and independent SQL (106 checks), and in the browser as Owner and Coach.
- [x] **5D — Activity categories, Coaching Drills (§11.8) and Cascade Activities** (our own layouts; no design received).
  Migration `V202612030005__coaching_drills.sql`; endpoints `/orgs/{orgId}/activity-categories`,
  `/orgs/{orgId}/coaching-drills` and `/orgs/{orgId}/cascade` (with `options`). Rules:
  - Drills are academy-wide: Coaching Drills view reads them; changing them needs Coaching Drills manage **and** a
    head-office role. Drill names are unique per academy; the category is optional; up to 6 pictures; a video is an
    https link (videos are not uploaded).
  - Categories: any staff reads; head office with Settings manage changes. Up to 4 levels; names unique under one parent.
    An inactive category (or anything under it) takes no new drills. A category with sub-categories or drills cannot be
    deleted. The scope (Staff / Class / Academy) is recorded and shown but restricts nothing yet.
  - Cascade: head office of the primary academy, with Settings manage and manage on what is copied, into its own
    affiliates. Copies, not links; same name is skipped and reported. A drill brings its category path and its own copy
    of the pictures; a category brings its sub-categories; a test brings parameters, options and norms. One request:
    up to 100 items, 20 academies and 300 pictures.
  - Checked through the API as Owner, Cluster Manager, Center Manager, Coach and head-office Admin / Manager, with SQL
    cross-checks (95 checks), and in the browser as Owner and Coach.
- [x] **5E — Lesson plans** (our own layouts; no design received, Acadware's screen was never captured). Migrations
  `V202612030007__lesson_plans.sql` and core `V202612030006__coach_lesson_plans.sql`; endpoints
  `/orgs/{orgId}/lesson-plans` (with `options`, `{id}/copy` and `{id}/items/order`). Rules:
  - The default **Coach role now has Coaching Drills manage** (was view). The migration raises existing Coach roles that
    still had view. Drills, categories and drill pictures still need a head-office role.
  - A plan is academy-wide (head office) or for one class, optionally one batch. Class roles read their own class's plans
    and published academy-wide ones, and write only for their own class; they may copy an academy-wide plan into it.
  - Up to 30 drills, 1-480 minutes each. Publishing needs at least one drill. An inactive drill cannot be added, but
    stays in plans that already use it. A drill used in a plan cannot be deleted. A copy is a new draft.
  - Deleting a batch leaves its plans with the class; a class with plans cannot be deleted.
  - Left out: the Session Tracker (session-based billing, Phase 6).
  - Checked through the API as Owner, Cluster Manager, Center Manager, Coach and head-office Admin / Manager, with SQL
    cross-checks (92 checks), and in the browser as Coach (build, reorder, publish, copy, edit, delete) and Owner (class
    choice, list filter). The print view was checked by applying its print styles on screen, and drag-to-reorder with
    scripted drag events; neither a real printout nor a real mouse drag has been tried.
- [x] **5F — Competition / Rank Master, competition results and student rating categories** (our own layouts; no design
  received). Migration `V202612040001__competitions_and_ratings.sql`; endpoints `/orgs/{orgId}/competition-master`
  (levels and ranks per sport), `/orgs/{orgId}/rating-categories` (with the 5 star labels) and
  `/orgs/{orgId}/students/{studentId}/competitions` and `/ratings`. Web: Settings → Competition / Rank Master and Student
  Rating Categories, Competitions and Rating tabs on the student profile, Rate Student in the Students row menu. Rules:
  - Levels, ranks, categories and star labels belong to one academy: any staff reads them; head office with Settings
    manage changes them. A level, rank or category that is in use cannot be deleted (a category can be made inactive).
  - Results and ratings need Student view to read and Student manage to change, in class scope. **Coaches only read**
    them by default. A deregistered student's records are read-only.
  - A result's level and rank must be of the same sport; no future dates. A rank's points are read from the master, so
    changing them also changes past totals.
  - Ratings are 1-5 stars with an optional comment. The newest per category is current and older ones stay as history
    (a mistake is deleted, not edited). Overall is the average of the current stars in active categories.
  - Results and ratings stay with the academy that recorded them when a student is transferred.
  - Left out: tournaments, the ranking tracker and the competition tracker graph.
  - Checked through the API as Owner, Cluster Manager, Center Manager, Coach and head-office Admin / Manager, with SQL
    cross-checks (124 checks), and in the browser as Owner (setup, refused deletes, inactive category), Center Manager
    (rate from the list and the profile, add and edit a result) and Coach (read-only).
- [x] **5G — Reports launcher** (§5, §11.9) and reports with CSV export (launcher, Attendance Tracker and User Login
  Status from the received designs; the other report screens our own layouts). Core migration
  `V202612040002__user_last_login.sql`; endpoints under `/orgs/{orgId}/reports` (`options`, `attendance-tracker`,
  `{report}`, each report with `export`). Built: Deregistered Student, User Login Stats, Kit Size, Communication History,
  Batch Allocation, Attendance Tracker, In/Out, Student Tags and Activity Status (lesson plans), plus a link to the 5C
  assessment reports. Rules:
  - Every report needs Reports view **and** view on its own module; class roles see their own class only. Coaches have
    no Reports by default.
  - CSV: UTF-8 with BOM, spreadsheet formulas guarded, times in India time, mobiles written as "(+91) …". Up to 10,000
    rows (Attendance Tracker 2,000 students).
  - Attendance Tracker: up to 31 days. Averages and percentage count approved sessions only; marks not approved yet are
    shown faded.
  - Sign-ins are recorded from this migration on (earlier ones are unknown). The last sign-in belongs to the user, not
    to one academy. Students have no sign-in accounts yet, so all show "No"; staff have no gender field. The Staff half
    of that report needs Staff view, which Center Managers do not have by default.
  - Coming soon, because nothing records the data: Student Referral, Renewal, Survey, Session Tracker, Student Session,
    Session Insight, Compliance Tracking and Athlete Daily Activities. Left out: Fees and the Payment Status column
    (Phase 6), and the red + and checkboxes on the sign-in design (purpose not known).
  - Checked through the API as Owner, Admin, Manager, Cluster Manager, Center Manager and Coach, with every report
    compared to independent SQL (96 checks), and in the browser as Owner, Center Manager and Coach. CSV content was
    checked through the API; a file has not been opened in Excel itself.
- [x] **5H — Remaining settings** (§10; our own layouts, no design received): Mobile Apps links, Social Media Handles,
  Terms & Conditions, Dashboard Configuration and full branding colours with a font. Migrations core
  `V202612040003__academy_settings_extra.sql` and academy `V202612040004__student_social_handles.sql`; endpoints under
  `/orgs/{orgId}` (`settings`, `settings/social-media`, `settings/dashboard`, `settings/theme`, `app-links`) and
  `/orgs/{orgId}/terms` (`draft`, `draft/publish`, `versions/{id}` with `acceptances`, `current` with `accept`). The
  switches and colours reach the web admin through `my-access`. Rules:
  - Changes need Settings manage **and** a head-office role (only Owner and Admin have Settings by default). Every staff
    member gets the colours, widgets and the social media switch; `app-links` and `terms/current` answer any active
    member of the academy, students included, for the future apps.
  - Social handles (Instagram, Facebook, LinkedIn) are a handle or an https link. While the switch is off, values sent
    are ignored and none are returned; what was saved stays and comes back when it is on again. CSV import does not
    carry them.
  - Terms are plain text or Markdown (raw HTML refused), shown as typed. One draft; publishing numbers it and a
    published version cannot be changed or removed. Only the version in force can be accepted. The acceptance report
    stays empty until the parent app exists.
  - Dashboard Configuration hides tabs on the web dashboard (a role still needs its permission). The Student dashboard
    list is only stored.
  - Colours are 6-digit hex values over fixed fonts, applied inside an academy (sign-in and academy selection keep the
    Athleet look). Registration-page colours are only stored. Data colours (charts, KPI cards) keep their own.
  - Checked through the API as Owner, Admin, Cluster Manager, Manager, Center Manager and Coach, plus a student-role
    member for the member endpoints (148 checks), and in the browser as Owner and Center Manager, at desktop and phone
    width.

### Phase 6 — Fees (last)
Scope: fee plans, payments (online + manual), partial payments, receipts, tax settings, cheque tracker, write-off,
extensions, exemptions, sales orders, EMI, revenue share, session-based billing and all fee reports (inventory,
"Deferred: Fees").

- [x] **Built** (commit `c2ceafa`, merged 4 Dec 2026; see Section 1). Our own layouts. The fee migrations were renumbered
  to `V202612070001` / `V202612070002` after they clashed with the lesson-plan migrations (commit `7907611`); a dev
  database that ran the old numbers needs a reset or `flyway repair`.
- [ ] **Payment provider integration**: no provider chosen yet. Only the `placeholder` gateway is usable; the Razorpay
  gateway is written but untested.
- [ ] **Testing**: deliberately deferred until the provider is integrated (API check, browser check, tester document
  as for Phases 1 and 2).
- [ ] **Fix before going live** (found in a code review, 7 Dec 2026):
  - The webhook is public and the default provider is `placeholder` (also in `application.yml`), which accepts the
    signature `placeholder-valid`, so anyone could mark an invoice paid. Reject webhooks unless the provider is real,
    and refuse to start in production without the provider keys.
  - The placeholder accepts any non-empty signature on "verify online payment".
  - The webhook does not compare the captured amount with the payment record before completing it.
  - The fee summary report loads every invoice in the range into memory and sums in Java; move the totals to SQL.
    Fee plans and assignments lists are not paged.
  - Coach roles: the backfill gives existing Coach roles Fees: View, but `DefaultRoles` gives new academies' Coach no
    Fees access. Decided: Coach gets Fees: View for their own class (see [decisions.md](decisions.md), D3).
  - Capture Acadware's Fee Plans, Payment Tracker and Cheque Tracker screens (structure only) and compare.

### After parity
- Athleet-specific extensions (see the Functionality Document linked in the README).
- Parent and Staff mobile apps (React Native) on the same API.

---

## 5. Open items and known gaps

- **Not yet captured from Acadware**: bulk import file format (our own CSV template is used meanwhile; the student profile
  and Add Student steps use our own layouts), Dashboard →
  Performance tab and the assessment report / leaderboard screens (built in 5C with our own layouts; compare when
  captured), Coaching Drills, Activity Categories and Cascade Activities (built in 5D with our own layouts, including
  what the category scope restricts), lesson plans (built in 5E with our own layouts), competition / rank master and student ratings (built in 5F with our
  own layouts), the report screens without a design (built in 5G with our own layouts), tournaments, competition tracker,
  expense approval dialog, request filters. Capture these
  (structure only) before building the matching screens.
- **No automated tests or CI yet.** Add them when the team decides to; until then, smoke-test the API and the UI by hand.
  The Phase 2 API end-to-end runner (106 steps) is a Python script kept outside the repo; turning it into repo tests
  (or a CI job against a throw-away database) is the quickest way to protect Phases 1 and 2 from regressions.
- **Fees untested**: Phase 6 is on `main` but waits for a payment provider; see the open items under Phase 6.
- **Email/SMS are not wired**: messages are only logged (dev) or dropped. Needed before invites and resets work outside dev.
- **Rate limiting is in-process**; move it to a shared store before running more than one backend instance.
- **Deployment**: no production environment, hosting or backup plan defined yet.

---

## 6. Updating this document

When a phase or item is finished, update Section 1 and tick it off here in the same pull request, so this file stays the
single place to see what is next.
