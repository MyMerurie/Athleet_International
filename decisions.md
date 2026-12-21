# Decisions

Product and access decisions for Athleet, with the reasoning, so they are not re-argued later. Each entry says what was
decided, what was recommended, and what it means for the code. Status: **Decided** (agreed, not built yet),
**Done** (built), **Open** (still to decide).

The default roles these refer to are seeded in
[DefaultRoles.java](backend/athleet-core/src/main/java/com/athleet/core/iam/service/DefaultRoles.java). Changes to the
defaults also need a migration so academies that already exist get the same permissions.

---

## D1. Cluster Manager is limited to an assigned set of classes

- **Date:** 2026-12-07 · **Status:** Built, not yet run against a database (2026-12-07)
- **Question:** Cluster Manager currently sees every class in the academy. Should it be limited to a chosen group?
- **Recommended:** Assign a set of classes. **Decided:** Assign a set of classes.
- **Why:** A "cluster" is a group of classes; seeing every class makes the role the same as a head-office Manager.
- **What it means for the code:**
  - A membership today has one `center_id`. A Cluster Manager needs many classes: add a membership-to-classes link
    table (or a cluster entity holding classes) and a migration.
  - `OrgAccess` today has a single `centerId`; access checks and every center-scoped query (`a.centerId()`,
    `requireCenter`) must accept a set of classes.
  - Staff invite / edit screen: choose the classes when the role is Cluster Manager.
- **Design choices (2026-12-07):**
  - **New role type `CLUSTER`** (recommended, chosen): role types become Head Office / Cluster / Class / Student. Any
    role of type Cluster asks for its classes when staff are invited or edited; the default Cluster Manager role
    becomes this type, and academies can create their own cluster roles.
  - **Existing Cluster Managers get no classes until assigned** (recommended was "assign all current classes"; chosen:
    none). After the change they see no class data until head office edits them and picks their classes.
  - **Classes are picked per person** (recommended, chosen): ticked on the staff invite / edit dialog; no named
    clusters screen.
  - A Cluster role is not "all classes", so it loses the head-office-only actions it had as a Head Office role
    (academy-wide definitions such as the test bank and drill library, classes, roles); it does a Center Manager's work
    across its classes, which is what the role was meant to be.
- **How it was built (2026-12-07):**
  - `RoleType.CLUSTER`; table `membership_center` (migration `core/V202612070003__cluster_role_type.sql`), which also
    turns the existing default "Cluster Manager" roles into CLUSTER roles with no classes.
  - `OrgAccess.centerIds` (null = every class) replaces the single `centerId`; every center-scoped query takes a
    `CenterScope` (all, or a set of class ids). Class roles behave as before (a set of one).
  - Staff dialog: role type Cluster asks for one or more classes; only head office can assign Head Office or Cluster
    roles. Roles page: a Cluster role type card.
  - Where a single class is needed (expenses, item requests, lesson plans) a cluster role with several classes must
    choose one; its punches are recorded without a class, like head office.
  - Web: `allCenters` in the org context replaces the "no single class" test for head-office-only screens; class
    pickers show the cluster's own classes.

## D2. Manager gets Settings: View

- **Date:** 2026-12-07 · **Status:** Done (2026-12-07) · Details and tasks: [next_steps_2.md](next_steps_2.md)
- **Question:** Only Owner and Admin can open Settings. Should Manager get access?
- **Recommended:** View only. **Decided:** View only.
- **Why:** Managers need to see how the academy is configured (fees, attendance rules, notifications); changing it
  stays with Owner / Admin.
- **What it means for the code:** add `SETTINGS: VIEW` to the Manager default role, plus a migration for existing
  Manager roles that still have the old default. Check every Settings section is read-only without `SETTINGS: MANAGE`.

## D3. Coach gets Fees: View for their own class

- **Date:** 2026-12-07 · **Status:** Decided · Details and tasks: [next_steps_2.md](next_steps_2.md)
- **Question:** Existing academies' Coach roles got Fees: View from the fee migration; new academies' Coach roles get
  no Fees access. Which should it be?
- **Recommended:** No Fees access. **Decided:** View only, own class.
- **Why:** Coaches can see whether their students' fees are paid. (The recommendation was to keep fees with managers;
  the decision was to give Coaches read access.)
- **What it means for the code:** add `FEES: VIEW` to the Coach default role, so new and existing academies match.
  Fee lists and reports are already limited to the user's class. Part of Phase 6 testing.

## D4. Coach gets Reports: View and Messaging: Manage for their own class

- **Date:** 2026-12-07 · **Status:** Done (2026-12-07) · Details and tasks: [next_steps_2.md](next_steps_2.md)
- **Question:** Coaches have no Reports and no Messaging. Which should they get?
- **Recommended:** Reports: View. **Decided:** Reports: View **and** Messaging: Manage.
- **Why:** Coaches need their class's attendance and student reports, and to message their own students' parents.
- **What it means for the code:**
  - Add `REPORTS: VIEW` and `MESSAGING: MANAGE` to the Coach default role, plus a migration for existing Coach roles.
  - Check reports a Coach opens are limited to their class, and that staff reports (In/Out, User Login Status) follow
    the Staff rules.
  - Check the New Message wizard limits a Coach to their own class / batches / students (no Academy-wide audience).
  - Messages are only logged until email / SMS is wired (deferred with Fees).

## D5. Center Manager gets Staff: View for their own class

- **Date:** 2026-12-07 · **Status:** Done (2026-12-07) · Details and tasks: [next_steps_2.md](next_steps_2.md)
- **Question:** Center Managers can't see the Staff list (they only have the staff picker inside Attendance). What
  should they have?
- **Recommended:** Staff: View, own class. **Decided:** Staff: View, own class.
- **Why:** A Center Manager runs one class and should see who works there. Inviting and editing staff stays with head
  office.
- **What it means for the code:** add `STAFF: VIEW` to the Center Manager default role, plus a migration. Check the
  staff list, staff details and the staff reports are limited to the class. (Cluster Manager already copies the Center
  Manager permissions and adds Staff: View, so it is unchanged.)

## D6. Parent app (Student role): first screens

- **Date:** 2026-12-07 · **Status:** Decided
- **Question:** What should parents see first in the Parent app?
- **Recommended:** Attendance, and Posts & notifications. **Decided:** Attendance, Posts & notifications,
  Assessments & ratings, and Fees.
- **What it means for the code:**
  - Parent app (React Native) on the same API, using member endpoints scoped to the parent's own child / children.
  - Build order suggested: Attendance and Posts & notifications first, then Assessments & ratings.
  - **Fees in the Parent app waits for the payment provider** (Fees, email and SMS are deferred together), so it
    comes last.
