# OPSGRID

**Logistics Operations. One Command Center.**

OPSGRID is a logistics operations control tower for operations managers and teams. You can monitor shipments, track deliveries, triage delayed shipments and resolve exceptions, compare carriers and analyse network performance, all in one dark, keyboard-friendly workspace.

It is a front-end application. All state lives in React Context and `useReducer` and is saved to `localStorage`. There is no backend. A deterministic generator seeds a consistent demo dataset of 250 shipments, 12 carriers, 40 exceptions and 600+ activity events.

---

## Screenshots

![Sign in](docs/screenshots/login.png)

| Command Center | Shipments |
| --- | --- |
| ![Command Center](docs/screenshots/dashboard.png) | ![Shipments](docs/screenshots/shipments.png) |
| **Analytics** | **Exception workflow** |
| ![Analytics](docs/screenshots/analytics.png) | ![Exception drawer](docs/screenshots/exception-drawer.png) |
| **Tracking** | **Carrier profile and reallocation** |
| ![Tracking](docs/screenshots/tracking.png) | ![Carrier drawer](docs/screenshots/carrier.png) |
| **Light theme** | **Mobile layout** |
| ![Light theme](docs/screenshots/light.png) | ![Mobile](docs/screenshots/mobile.png) |

The screenshots were captured from the running app with headless Chrome.

---

## Authentication (frontend demo)

OPSGRID opens on a sign-in page (`/login`). Every workspace route is protected.

- **One-click demo:** **Continue with Demo Account** signs you in as *Alex Morgan, Operations Administrator* (`alex@opsgrid.demo`). No password is needed.
- **Sign up:** creates a local demo account in this browser only. No server account is created and no email is sent. You can then sign in with that email and password.
- **Remember me:** when ticked, the session is kept in `localStorage` for 30 days and survives closing the browser. When unticked, it is kept in `sessionStorage` and survives a refresh but ends when the browser closes.
- **Logout:** in the account menu (top right). It clears the session and returns you to `/login`.
- **Forgot password:** explains that recovery isn't available in demo mode. It does not pretend to send an email.

> **Not production security.** Auth runs entirely in the browser. Stored data can be read and edited by anyone using that browser. No passwords or tokens are stored: sessions hold only non-sensitive profile and session metadata, and local accounts keep only a salted PBKDF2 hash. To use a real backend, replace `src/features/auth/services/authService.js`; the `useAuth()` API stays the same.

---

## Technology stack

| Concern | Choice |
| --- | --- |
| UI | React 18, JavaScript (ES2022) |
| Build | Vite 5 |
| State | React Context API + `useReducer` (no external state library) |
| Routing | React Router 6 (`BrowserRouter` + `useRoutes`, lazy route chunks) |
| Styling | Vanilla CSS with design tokens (custom properties) |
| Charts | Recharts |
| Icons | Lucide React |
| Dates | date-fns |
| Tests | Vitest + React Testing Library + jsdom |

`uuid` is not used. Reducers derive every id deterministically from a per-action nonce, and shipments and exceptions use readable sequential ids (`SHP-000251`, `EXC-0041`).

---

## Getting started

Requirements: Node.js 18+ (developed on Node 24) and npm.

```bash
npm install        # install dependencies
npm run dev        # start the dev server at http://localhost:5173
npm test           # run the full Vitest suite once
npm run test:watch # watch mode
npm run build      # production build into dist/
npm run preview    # serve the production build locally
```

On first load, OPSGRID generates the seeded demo dataset and saves it to `localStorage` under the key `opsgrid:v-state`. To restore the original data or generate a new dataset from another seed, go to **Settings → Data management**.

---

## Architecture overview

```
src/
  app/            App root, routes, navigation config, side-effect controllers
  context/        OpsProvider (useReducer + persistence) and split contexts
    hooks/        useShipments, useExceptions, useCarriers, useActivity, useUI, useOpsDispatch…
  reducers/       root reducer, domain transitions, undo/redo, action creators
  services/       pure business logic: status rules, validation, analytics, CSV, storage, simulator
  data/           domain constants, seed reference data, deterministic generator
  components/     ui/ (design system), layout/ (shell), charts/
  features/       one folder per module: auth, profile, dashboard, shipments, tracking, exceptions, analytics, carriers, activity, settings
  hooks/          generic hooks (URL state, debounce, focus trap, shortcuts…)
  utils/          dates, formatting, ids, seeded PRNG
  styles/         tokens, base, layout, components, charts, pages
tests/            unit/ (reducers, rules, analytics, storage, CSV, seed) and ui/ (routing, workflows)
docs/             architecture, Context API, data model and feature docs
```

- **One coordinated reducer, many contexts.** A single root reducer owns the whole state tree, so a cross-domain change is one atomic transition. For example, a status change updates the shipment, appends a tracking event, logs activity, raises an exception and sends a notification. Each domain slice is published through its own context, and `dispatch` has a separate stable context. See [docs/CONTEXT_API.md](docs/CONTEXT_API.md).
- **Business rules live in pure services.** `statusRules`, `validation`, `analytics` and `csv` hold the business logic. The UI, the reducer and the CSV importer all use them, so each rule is defined once.
- **Derived data is never stored.** KPIs, charts and carrier scorecards are computed with memoised selectors from the shipment, exception and carrier collections.
- **Undo/redo** records entity patches with conflict detection rather than full state snapshots.

The full write-up and Mermaid diagram are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Features

- **Command Center:** KPIs with period-over-period deltas, volume, delivery performance, status distribution, carrier scorecard, critical exceptions and recent activity. All of it responds to date range filters.
- **Shipments:** a data table with debounced search, multi-filters, an ETA filter, multi-column sort (Shift+click), pagination, row selection, bulk status/priority/carrier/delete actions, column visibility, CSV export (filtered or selected rows) and CSV import with per-row validation and a preview.
- **Shipment detail:** route progress, a live tracking timeline, status history, a validated status workflow with override confirmation, notes, exception reporting, edit and delete.
- **Tracking:** lookup by tracking number, ETA countdown, timeline, status changes and exception indicators.
- **Exception Center:** severity-ranked queue, filters, owner assignment, Open → Investigating → Resolved workflow with required resolution notes, an optional follow-up shipment status, reopen, notes and full history.
- **Analytics:** current-vs-previous comparison, on-time trend, carrier comparison by metric, delay distribution, status mix, duration by priority, and an exportable CSV report.
- **Carriers:** directory with derived performance, status management (Active, Probation or Suspended, with confirmation), allocation overview, side-by-side comparison of up to 3 carriers, and reallocation of active shipments.
- **Activity:** an append-only audit log generated by real actions, grouped by day, with filters by type, entity, actor and date, plus CSV export.
- **Settings:** profile, theme (dark, light or system), density, reduced motion, notification levels, table defaults, dashboard widgets, live-mode interval, data reset, seeded regeneration and a JSON backup.
- **Authentication:** premium split-screen sign-in, sign-up and forgot-password pages; one-click demo login; remember me; protected routes that return you to the page you asked for; a profile page; an account menu with logout.
- **Platform features:** a command palette (Ctrl/⌘+K), keyboard shortcuts (`g` then a key to navigate, `n`, `/`, `?`, Ctrl+Z / Ctrl+Shift+Z, Ctrl+B), a notification center, toasts, simulated live mode, URL-synced filters, error boundaries, loading skeletons, empty states and a responsive mobile layout.

See [docs/FEATURES.md](docs/FEATURES.md) for detail.

---

## Demo limitations

These limits are intentional for a front-end-only demo:

- **No backend.** Data lives in one browser's `localStorage` and is not shared between browsers or users. If two tabs are open, the last one to save wins; there is no cross-tab sync.
- **Simulated tracking.** OPSGRID does not connect to any carrier API. Seeded events are labelled "Carrier EDI Feed", and live mode generates updates locally. Every live-mode update is tagged **Simulated** in the UI.
- **Bounded history.** The activity log keeps the newest 1,000 entries, the notification center keeps 50, and undo history keeps 40 steps for the current session only (it is not saved).
- **Undo scope.** Undo covers shipment and exception changes, including carrier reallocation. Carrier status changes and preferences cannot be undone. Undo is refused if the affected record changed afterwards, for example through live mode. The activity log is append-only, so undo adds an entry rather than deleting one.
- **Seed anchoring.** Seed dates are generated relative to the moment the dataset is created, then saved, so the demo always looks current. Resetting the data on a later day keeps the same structure but shifts the dates.
- **Fonts.** The UI uses Inter if it is installed and otherwise falls back to the system font stack. No web fonts are downloaded.
- **Auth is a demo.** Sign-in is simulated in the browser (see *Authentication* above). Accounts exist only in the browser where they were created, and the operations dataset is shared by every user of that browser.

---

## Deployment

`npm run build` outputs a static site to `dist/`. Because the app uses client-side routing, the host must serve `index.html` for any path it doesn't recognise:

- **Netlify:** add a `public/_redirects` file containing `/*  /index.html  200`.
- **Vercel:** add a `vercel.json` with `{ "rewrites": [{ "source": "/(.*)", "destination": "/" }] }`.
- **GitHub Pages / S3 / nginx:** route 404s to `index.html`, or use `try_files $uri /index.html;` on nginx.

No environment variables or secrets are needed.

---

## Testing

The Vitest suite has 120 tests across 13 files:

- **Unit:** status transition rules, reducer CRUD and atomic transitions, exception workflow, carrier reallocation, live-mode determinism, undo/redo including conflict handling, derived analytics, storage round-trips, invalid-data recovery and v1→v2 migration, CSV parsing and import validation, seed integrity and determinism, and form validation.
- **Auth:** reducer actions, validation, safe redirects, demo login, remember-me storage, session restore and discarding of malformed/expired sessions, signup (including password mismatch and duplicate email), no plaintext password stored, invalid login, logout, protected and public route redirects, the profile page and the forgot-password page.
- **UI** (full app, memory router): every route renders without console errors, the redirect and 404 routes work, sidebar navigation works, shipments can be created and validated, search filters the table, delete plus undo works, status changes go through the override confirmation, exceptions can be resolved, the command palette and `g`-shortcuts work, tracking lookup works, the notification center works, the live-mode interval starts and is cleaned up, the theme switches, and preferences persist across a reload.
