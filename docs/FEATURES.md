# Features

## Authentication (`/login`, `/signup`, `/forgot-password`, `/profile`)
- **Sign in:** a split-screen page with a cinematic SVG hero (night skyline, delivery van, light trails) and four feature highlights. Email and password fields have inline validation, a show/hide password toggle, Remember me and a Forgot password link. Buttons show loading spinners.
- **Demo login:** **Continue with Demo Account** signs in as Alex Morgan (Operations Administrator) in one click, with no credentials.
- **Sign up:** full name, email, password (with a strength meter) and confirmation, all validated inline. Accounts are registered locally in this browser.
- **Forgot password:** honestly states that recovery is unavailable in demo mode, and offers the demo account or sign-up instead.
- **Routing:** every workspace route requires sign-in. Signed-out visitors are sent to `/login` and returned to the page they asked for afterwards. Signed-in users visiting `/login` or `/signup` go to the dashboard.
- **Account menu:** shows the avatar, name and role. It contains My Profile, Account Settings, theme toggle, shortcuts and Logout.
- **Profile page:** name, email, role, account type, user id, sign-in method, session start, persistence and expiry.
- **Responsive layout:** the panel ratio adjusts on tablets; on phones the hero is hidden and only the branding and form are shown.

## Module 01: Command Center (`/dashboard`)
- **Date range control:** presets for 7, 14, 30 and 90 days and All, plus a custom from/to range. The range is stored in the URL (`?range=7d` or `?from=…&to=…`), and the default comes from Settings.
- **Six KPIs:** total, in transit, delivered, delayed, delivery success rate and on-time rate. Each shows the change against the previous period of the same length, with an arrow, a sign and colour. Hovering the info icon shows the metric's definition.
- **Charts:**
  - Shipment volume: created vs delivered, daily up to 45 days and weekly beyond.
  - Delivery performance: on-time vs late.
  - Status distribution: a ranked bar list whose rows link to filtered shipments.
  - Carrier scorecard.
- **Lists:** critical and high open exceptions, and recent activity.
- Every chart has a legend, tooltips, a table view and an empty state. Widgets can be shown or hidden in Settings.
- While live mode is running, a "Simulated live mode" banner is shown.

## Module 02: Shipment management (`/shipments`, `/shipments/:id`)
- **Table:** tracking ID, customer, origin, destination, carrier, status, priority and ETA. Created date and weight can be turned on as optional columns. Rows show an open-exception flag and an "Overdue" marker.
- **Search:** debounced, matching tracking number, customer, id and reference. Press `/` to focus the search box.
- **Filters:** status (with counts), carrier, priority, ETA date range and "overdue only". Active filters appear as removable chips, with a "Clear filters" button.
- **Sorting:** click a column header to sort, Shift+click to add a secondary sort. Sort order is shown on the header and announced through `aria-sort`.
- **Pagination:** 10, 25, 50 or 100 rows per page. The choice is saved as a preference.
- **Selection:** per row, select all on the page (tri-state), or "select all N matching".
- **Bulk actions:** update status (shows which rows can move directly, which need an override and which are skipped), set priority, assign carrier, export, and delete with confirmation.
- **Column visibility:** chosen from a popover and saved.
- **Create and edit:** shared validation with the importer, a city picker that fills in region and country, and a rule that suspended carriers cannot be chosen. Status changes are not part of the edit form; they go through the status workflow.
- **Delete:** asks for confirmation, removes linked exceptions as well, and can be undone.
- **CSV export:** the filtered view, the selected rows, or everything (from the command palette). Exported values are protected against spreadsheet formula injection.
- **CSV import:** drag-and-drop or file picker (up to 2 MB) and a downloadable template. Every row is validated with field-level reasons, including duplicate tracking numbers within the file, unknown or suspended carriers and impossible dates. A preview lets you filter to all, valid or invalid rows, and only valid rows are imported, as a single undoable step.
- **Detail page:** route progress, a timeline that updates as events are added, status history (from → to, actor, override flag), notes, an overview, carrier contact and linked exceptions. Actions: track, edit, report exception, delete, update status.

## Module 03: Tracking (`/tracking?q=`)
- Look up by tracking number or shipment id. Partial matches are listed. Without a search, recently updated active shipments are shown.
- Shows an ETA summary (arriving in N days, overdue or delivered), route progress, the event timeline, status changes, exception indicators, carrier information, and a "record status update" action.
- States clearly that the data is local and simulated. There is no fake carrier integration.

## Module 04: Exception Center (`/exceptions`)
- **Summary:** open, critical open, unassigned, resolved, average resolution time and categories affected.
- **Views:** Open, Resolved and All. You can search and filter by category, severity and owner (including unassigned). The default sort is severity, then age.
- **Drawer** (`?selected=EXC-…`):
  - Related shipment link.
  - Owner assignment and severity change.
  - Workflow: Open → Investigating → Resolved. Resolving requires notes and can optionally set a follow-up shipment status (with override confirmation if needed).
  - Reopen with a reason, investigation notes, and the full history.
- Resolution logs activity, adds a note to the shipment timeline and sends a notification.

## Module 05: Analytics (`/analytics`)
- Range control and a "compare with previous period" switch.
- **Six KPIs with deltas:** shipments, delivered, on-time rate, success rate, average delivery time (where lower is better) and overdue.
- **Charts:**
  - Volume: either the current and previous periods overlaid by day number, or created vs delivered.
  - On-time percentage over time.
  - Carrier comparison: on-time %, success %, average transit or volume.
  - Delay distribution: delivered-late plus active-overdue.
  - Status distribution.
  - Average delivery duration by priority.
- Full carrier scorecard.
- **Export report:** a CSV with the summary (current vs previous), the carrier table, the volume series, the delay buckets and the durations. The export is logged to activity.

## Module 06: Carriers (`/carriers`)
- Directory cards with mode, SLA, HQ, regions, volume, active count, average transit, and on-time and success bars. Search, status and mode filters are stored in the URL.
- Shipment allocation chart and a network health summary by status.
- Compare up to 3 carriers side by side; the best value in each row is highlighted.
- **Carrier drawer:**
  - Status change. Probation and Suspended require confirmation and accept an optional reason.
  - Metrics, capacity utilisation and contact details.
  - Active shipments with checkboxes, and reallocation to another carrier (suspended carriers are excluded).

## Module 07: Activity (`/activity`)
- An append-only audit log produced by actions: shipment create, update, delete and status changes; carrier changes; exception create, assign, update, resolve and reopen; carrier status changes; reallocation; imports; exports; data resets; undo and redo; live mode; profile changes.
- Each entry has an id, type, related entity (linked if it still exists), description, timestamp and actor.
- Filter by search, event type, entity type, actor and date range. Entries are grouped by day with "show more" paging, and the filtered set can be exported to CSV.

## Module 08: Settings (`/settings`)
- **Profile:** name, role and email. The name becomes the actor on new activity entries.
- **Appearance:** dark (default), light or system theme; comfortable or compact density; reduced motion.
- **Notifications:** turn critical, warning, success and info notifications on or off.
- **Tables:** default page size and default columns.
- **Dashboard:** default range and which widgets are shown.
- **Live mode:** update interval and start/stop.
- **Data:** schema and storage information, reset to the original seed, regenerate from a chosen or random seed (with confirmation), and export a JSON backup.

## Cross-cutting features
- **Command palette** (Ctrl/⌘+K): searches pages, shipments, exceptions and carriers, and runs commands (create, import, export, live mode, theme, sidebar, undo/redo, shortcuts). Fully keyboard-driven.
- **Keyboard shortcuts:**
  - `g` then a letter navigates: `d` Overview, `s` Shipments, `t` Tracking, `e` Exceptions, `a` Analytics, `c` Carriers, `l` Activity, `,` Settings.
  - `n` new shipment, `/` focus search, `?` show shortcuts.
  - Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y undo and redo; Ctrl+B toggles the sidebar; Esc closes dialogs and menus.
  - Shortcuts are ignored while typing in a field.
- **Undo/redo:** available from the top bar, the palette or shortcuts, with a label showing what will be undone. Conflicts with later changes are detected.
- **Notification center:** critical, warning, success and info levels; unread badge; mark one or all read; dismiss; clear; links to the related record.
- **Toasts:** short confirmation messages after actions.
- **Simulated live mode:** deterministic per tick, can be started and stopped, its interval is cleared on stop and unmount, and every update is labelled "Simulated".
- **Resilience:** an error boundary on each route (reset when you navigate) and one at the root, loading skeletons for lazy-loaded routes, empty states everywhere, and recovery from invalid saved data.
- **Responsive layout:** below 960px the sidebar becomes a drawer; below 720px tables become stacked cards and the top bar becomes compact.
