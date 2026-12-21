# Design

How the Athleet web admin looks and behaves, so every screen matches. This describes what the code already does. When
building a screen, reuse the pieces below instead of styling from scratch.

- Colours, fonts and component defaults: [web/src/theme.ts](web/src/theme.ts)
- Shared building blocks: [web/src/components/common.tsx](web/src/components/common.tsx)
- App frame (top bar, sidebar): [web/src/components/Shell.tsx](web/src/components/Shell.tsx)
- Dropdown data hooks: [web/src/components/options.ts](web/src/components/options.ts)

Stack: React + MUI (Material UI). Styling goes through the theme and `sx`; there are no CSS files per screen.

---

## 1. Principles

1. **Like-for-like with Acadware first.** Same screens, fields and wording; Athleet's own look on top (see
   [next_steps.md](next_steps.md)). Where no Acadware screen was captured, build "our own layout" from the patterns here.
2. **One way to do each thing.** A list is always a `TableCard`, a status is always a `StatusPill`, a confirm is always
   a `ConfirmDialog`. If a screen needs something new, add it to `common.tsx` so the next screen can reuse it.
3. **Never hard-code colours.** Use `BRAND`, the theme palette (`primary.main`, `text.secondary`) or `theme.surfaces`.
   Academies can rebrand (Settings → Branding Preference), and hard-coded colours do not follow.
4. **Show only what the user may do.** Hide actions the user's role cannot perform (`can(module, 'MANAGE')`,
   `allCenters`) instead of showing them and failing. The backend still checks everything.
5. **Plain words.** Labels and messages use the academy's own terms (the configurable class label, `centerLabel`) and say
   what happened and what to do next.

---

## 2. Colour

Defined in `BRAND` (`theme.ts`). The left column is the default look; academies may override some of them (section 3).

| Token | Value | Used for |
|---|---|---|
| `primary` | `#2A6CB3` | Buttons, links, selected items, values in key/value lists |
| `navy` | `#1E3A5F` | Top bar text and icons |
| `orange` | `#FF7A00` | Accent bar under titles, selected tab underline, headcount pills, secondary colour |
| `red` / `redDark` | `#E74C3C` / `#D43F2F` | The round "add" button, errors, destructive actions |
| `pink` | `#FF4081` | Student count pills |
| `green` / `greenDark` | `#2ECC71` / `#1E7B4B` | Success, "Active" status |
| `bg` | `#F4F8FC` | Page background, table header background |
| `border` | `#DEE5EC` | Dividers, table row lines, card borders |
| `text` | `#1F2937` | Body text |
| `muted` | `#6B7280` | Secondary text, icons in inputs |
| `cardShadow` | `0 2px 6px rgba(16,24,40,.08)` | Every card and raised button |

**Tints** (`TINT`): each brand colour has a pale fill and a deeper arc shade for KPI cards and charts.

**Status tones** (`StatusPill`, `TypeChip`): `green` (active, approved, present), `grey` (not marked, draft, inactive),
`blue` (head office, informational), `red` (rejected, absent, overdue), `orange` (pending, submitted).

Charts follow their own palette in [web/src/components/charts.tsx](web/src/components/charts.tsx).

---

## 3. Academy branding

Settings → Branding Preference lets an academy change colours and font. `buildTheme(custom)` turns that into the MUI
theme plus `theme.surfaces`:

| Setting | Reaches |
|---|---|
| Button background / text | `palette.primary` (every primary button, selected nav item, links) |
| Page background / text | Page background and text sitting directly on it |
| Header background / text | `PageHeader` |
| Card header background / text | `SectionCard` titles |
| Tab underline | The accent bar under titles and the selected tab indicator |
| Nav header background / text / menu | Top bar |
| Nav background | Sidebar (its text picks dark or white automatically for contrast) |
| Font family | Roboto (default), Inter, Poppins, Open Sans, Arial, Georgia |

So: read colours from the theme (`t.palette.primary.main`, `t.surfaces.accentBar`), not from `BRAND`, wherever the
academy's colour should show. Data colours (charts, KPI cards) keep their own colours.

---

## 4. Type

- Font: the academy's choice, default **Roboto**.
- Page title (`PageHeader`): 32px desktop / 26px phone, bold, with the accent bar under it.
- Dialog title: 20px bold, with a short accent bar under it (built into the theme).
- `h4`–`h6`: bold. Buttons: normal case (no capitals), weight 500.
- Table headers: weight 500 on the pale `bg` fill. Body text 14px.

---

## 5. Shape and spacing

- Corner radius: 8px for cards, menus and alerts; 12px for dialogs; 6px for buttons; pills fully round.
- Cards: white, no visible border, soft `cardShadow`.
- Inputs: small size and full width by default (`TextField`, `FormControl`).
- Page padding: 16px phone, 24px tablet, 32px desktop (set by `Shell`). Space between page header and content: 24px.
- Table rows: 14px vertical padding (12px for `size="small"`); faint primary tint on hover.

---

## 6. App frame

- **Top bar**: academy name, "Primary view" chip in the primary academy's group view, Settings gear (only with
  Settings access), notifications bell, user menu (Academy Profile, My Attendance).
- **Sidebar**: one item per module the role can see (`Shell.tsx` `navItems`). On desktop it is collapsed to icons;
  hovering opens it over the page with the page blurred; the button beside the ATHLEET name pins it open. Phones use a
  drawer. Sign out is the last sidebar item.
- New modules: add one entry to `navItems` with its `AppModule`; the sidebar hides it automatically for roles without
  View access.

---

## 7. Building blocks (`common.tsx`)

| Component | Use it for |
|---|---|
| `PageHeader` | Every page: title, accent bar, optional subtitle, page-level actions on the right |
| `HeaderButton` | White raised page action next to the title, e.g. "Import Students" |
| `Panel` | Any white content card |
| `SectionCard` | Card with a title, accent bar, optional ⓘ tip and a corner action (dashboards, profile tabs, settings) |
| `TableCard` | Every list: toolbar (left slot, search, filter button, red add button), table, footer |
| `SearchBox` | Search input (280px, magnifier icon); pair with `useDebounced` so typing doesn't call the API per key |
| `RoundButton` | The light blue filter button and the red add button (used by `TableCard`) |
| `FilterPopover` | Filter panel under the filter button, with Apply / Clear |
| `Segmented` | Pill tabs inside a card toolbar, e.g. Active / Submitted / Inactive |
| `SquarePagination` | The ‹ 1 2 3 › pager under tables |
| `StatusPill` | A record's state: outlined pill with a coloured dot ("● Active") |
| `TypeChip` | A category tag: tinted square-cornered chip ("Head Office", "Student") |
| `CountPill` | A solid round count (pink students, orange headcount), clickable when it opens a list |
| `KeyValueList` | Label left, blue value right, divided rows (Academy Profile style) |
| `EmptyState` | Nothing to show: round tinted icon and one sentence |
| `ConfirmDialog` | Any confirmation; `danger` makes the button red for destructive actions |
| `Underline` | The short accent bar, if a custom title needs one |
| `useForm` / `clean` | Form values with per-field API errors; `clean` drops empty strings before sending |
| `Loading` (`App.tsx`) | Full-area spinner while a page's first data loads |

---

### Phones (narrower than 900px)

| Component | Use it for |
|---|---|
| `Table` (`Table.tsx`) | Every table, instead of MUI's. Each row becomes a card headed by its first column; tapping shows the rest. `data-primary` picks a different heading cell, `data-keep` keeps a control visible, `phone="open"` is for editing grids |
| `PageTabs` (`PageTabs.tsx`) | Switching between a page's views: pills on a laptop, a bottom bar with arrows on a phone. Filters that only narrow a list stay `Segmented` |
| `LaptopOnly` (`LaptopOnly.tsx`) | A section that is not offered on phones: Roles, Staff, Expense, Posts, Fees, Messaging (set in `App.tsx`) |

A row that opens something on click also needs a button for it on phones, because the first tap only opens the card.

---

## 8. Screen patterns

### List screen
`PageHeader` → `TableCard` with:
- `toolbarLeft`: a `Segmented` status switch, or page filters (dates, class select).
- `onSearch` (debounced), `onFilter` only if the API accepts filters, `onAdd` only if the user may create.
- Table: header row on the pale fill; first column the name (blue, links to the record when it has a page); status as
  `StatusPill`; actions last, as small blue icon buttons with a tooltip, or a ⋮ row menu when there are more than two.
- Footer: `SquarePagination` (page size 10 on most lists; up to 25 where rows are short).
- No rows: `EmptyState` inside the card.

### Record page
`PageHeader` (name, subtitle) → tabs (`Tabs`, orange indicator; keep the tab in the URL, e.g. `?tab=injuries`) →
`SectionCard`s per block.

### Dialog (add / edit)
- Sizes: `xs` confirmations and small pickers, `sm` most forms, `md` long forms (staff, student), `lg` only for wide
  content.
- Title "Add X" / "Edit X". Errors as an `Alert` at the top; field errors under each field (from `useForm`).
- Group fields under small `overline` headings ("Role", "Personal details"); 2–3 fields per row on desktop, one on phone
  (`Grid` with `size={{ xs: 12, sm: 6 }}`).
- Actions bottom right: **Cancel** (text button) then the primary action (contained). Disable the primary action while
  saving or while required fields are empty.
- Single choice from a list: `TextField select`. **Several choices**: `Select multiple` with a checkbox in each option
  and the picked ones shown as small `Chip`s, full width (see the Coach(s) picker in `ClassDialogs.tsx`, the Cluster
  classes picker in `StaffPage.tsx`). For long lists with search, `Autocomplete multiple` with checkboxes
  (`AssessmentDialog.tsx`).

### Settings section
Settings page has a left list of sections (icon + label) and the chosen section on the right. Add a section by adding it
to `SECTIONS` in `SettingsPage.tsx` and a component under `pages/settings/`. Without `SETTINGS: MANAGE` the section is
read-only.

### Dashboard
KPI cards on tinted fills, charts from `charts.tsx`, each block in a `SectionCard` with an ⓘ tip explaining the figure.

---

## 9. Roles and scope in the UI

From `useOrg()`:
- `can(module, level)`: hide screens and actions the role lacks (`'MANAGE'` for anything that changes data).
- `allCenters`: true only for head office. Use it for head-office-only actions (academy-wide definitions, adding
  classes, academy-wide posts and messages).
- `access.centerId`: the one class a user is fixed to (a class role, or a cluster role with one class). Use it to
  pre-fill and lock class pickers; never treat "no centerId" as "head office" (a cluster role with several classes has
  none). Class dropdowns from `useCenterOptions` already list only the user's own classes.
- `centerLabel` (and `plural(centerLabel)`): the academy's word for a class. Never write "Class" or "Center" literally.

---

## 10. Text, dates and numbers

- Dates and times: `fmtDate` / `fmtDateTime` from `useOrg()` (the academy's date format). Missing values show `-`.
- Money: the academy's currency (Settings → Branding Preference).
- Buttons say the action ("Save", "Add shift", "Deregister"), not "OK". Confirmations name the thing and the effect.
- Errors from the API are shown as they come (`errorMessage(e)`); they are written for users.

---

## 11. Accessibility

- Icon-only buttons have an `aria-label` and a `Tooltip`.
- Status is never colour alone: pills always carry a word.
- The sidebar text colour is chosen for contrast against the academy's nav colour (4.5:1).
- Keep tap targets at least 40px (the round toolbar buttons are 40×40).

---

## 12. Known deviations to clean up

Screens that do not follow this yet (found 2026-12-07):

- **Fees** (`FeesPage.tsx`): built separately; uses MUI tables and tabs directly and only two shared components. Move
  its lists onto `TableCard`, `StatusPill` and `SquarePagination` when Fees is tested.
- **Expense** (`ExpensePage.tsx`): 19 hard-coded hex colours; these don't follow academy branding. Replace with `BRAND`
  / theme colours.
- **Request** (`RequestPage.tsx`): 4 hard-coded hex colours.
