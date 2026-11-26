# Architecture

OPSGRID is a single-page React application. All application state is owned by one `useReducer` inside `OpsProvider` and published through domain-specific contexts. Business rules are pure functions in `src/services`. Feature modules in `src/features` combine the domain hooks, services and design-system components.

## System diagram

```mermaid
flowchart LR
  subgraph UI["Feature modules (src/features)"]
    D[Dashboard]
    S[Shipments + Detail]
    T[Tracking]
    E[Exceptions]
    A[Analytics]
    C[Carriers]
    L[Activity]
    ST[Settings]
  end

  subgraph Shell["App shell (src/components/layout)"]
    SB[Sidebar] --- TB[Topbar]
    TB --- CP[Command palette]
    TB --- NC[Notification center]
  end

  subgraph Context["Context layer (src/context)"]
    direction TB
    DC[(DispatchContext\nstable dispatch)]
    SC[(ShipmentStateContext)]
    EC[(ExceptionStateContext)]
    CC[(CarrierStateContext)]
    AC[(ActivityStateContext)]
    UC[(UIStateContext)]
    HC[(HistoryStateContext)]
  end

  subgraph Store["OpsProvider: useReducer(appReducer)"]
    direction TB
    H[withHistory\nundo / redo patches] --> R[rootReducer]
    R --> ST1[shipmentTransitions]
    R --> ET[exceptionTransitions]
    R --> CT[carrierTransitions]
    R --> UR[uiReducer]
  end

  subgraph Services["Pure services (src/services)"]
    SR[statusRules]
    V[validation]
    AN[analytics selectors]
    CSV[csv import/export]
    SIM[liveSimulator]
    STO[storage + migrations]
  end

  UI -- "useShipments() / useExceptions() / …" --> Context
  Shell --> Context
  UI -- "dispatch(actionCreator())" --> DC
  DC --> Store
  Store -- "new slice references" --> Context
  ST1 --> SR
  ST1 --> V
  R --> SIM
  UI --> AN
  UI --> CSV
  Store -- "debounced save" --> STO
  STO -- "load + migrate + validate" --> Store
  STO <--> LS[(localStorage)]
  LMC[LiveModeController\nsetInterval] -- "liveTick()" --> DC
```

## Layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| Routing and shell | `src/app`, `src/components/layout` | Route table with lazy-loaded modules, sidebar and drawer, top bar, breadcrumbs, command palette, global shortcuts, error boundary and Suspense per route. |
| Feature modules | `src/features/*` | Page composition. They read state through domain hooks, derive views with memoised selectors, and dispatch action creators. |
| Design system | `src/components/ui`, `src/components/charts`, `src/styles` | Tokens, buttons, fields, badges, modal and drawer, popover, data table, pagination, KPI tile, toasts, chart primitives. |
| Context | `src/context` | One reducer and seven contexts (six state, one dispatch). Persistence effects live here. |
| Reducers | `src/reducers` | Pure, deterministic state transitions. Cross-domain business operations are implemented as atomic functions. |
| Services | `src/services` | Pure business logic shared by the UI, the reducers and the importer: status rules, validation, analytics, CSV, storage and migrations, simulator. |
| Data | `src/data` | Domain constants, fictional reference data, and the seeded generator. |

## Authentication layer

Auth is its own feature module (`src/features/auth`) with its own `AuthProvider`, and it is kept separate from the operations store:

```
App
 └─ AuthProvider (useReducer: AuthReducer)        ← auth state + login/signup/loginWithDemo/logout/clearError
     └─ OpsProvider (operations store)
         └─ AuthSessionSync                       ← signed-in user becomes the activity actor; logout stops live mode
         └─ Router
             ├─ PublicRoute    → /login, /signup, /forgot-password   (signed-in users are redirected)
             ├─ ProtectedRoute → AppShell → dashboard, shipments, …, profile
             └─ *              → in-app 404 when signed in, public 404 otherwise
```

- `authService` is an adapter, and the only module that touches credentials or storage. It is injected into `AuthProvider`, which lets tests use in-memory storage.
- The session is restored synchronously in the reducer's lazy initializer, so refreshing never flashes the login page.
- Post-login redirects happen in a single place (`PublicRoute`). Only in-app paths are allowed, via `safeRedirectPath`. After an explicit logout, the user is not bounced back to their previous page.
- A remembered session that is removed in another tab signs this tab out too, via the `storage` event.

## Key decisions

### 1. One reducer, split contexts
A single root reducer makes multi-domain operations atomic. A status change touches shipments, exceptions, activity and notifications in one step. Each slice keeps its object identity when it doesn't change, and each slice has its own context, so a component subscribed only to carriers doesn't re-render when a shipment changes. Components that only dispatch subscribe to `DispatchContext`, whose value never changes. See [CONTEXT_API.md](CONTEXT_API.md).

### 2. Pure, replayable reducers
Action creators (`src/reducers/actions.js`) attach `meta.nonce` and `meta.timestamp`. Reducers never call `Date.now()` or `Math.random()`. Every event, activity and notification id comes from the nonce (`deriveId`), and primary entities take the next value of a sequence counter stored in `state.meta.sequences`. Replaying an action therefore yields identical state, which makes the reducers easy to test and safe to run twice under `StrictMode`.

### 3. Business rules in services, enforced twice
`statusRules.getTransition(from, to)` classifies every transition as `normal`, `override` or `invalid`. The UI uses it to build option lists and to require confirmation. The reducer calls it again and treats invalid or unconfirmed transitions as no-ops, so even a crafted dispatch cannot put the data into an invalid state. Shipment validation is shared in the same way by the form, the CSV importer and the reducer guards.

### 4. Derived data is computed, not stored
Analytics (`src/services/analytics.js`) are pure functions over the collections. Pages compute them with `useMemo`, keyed on the slice reference and the resolved date range. Rates return `null` when there is no denominator, and the UI shows "—" rather than a misleading 0%.

### 5. Undo/redo as entity patches
`withHistory` wraps the root reducer. For undoable actions it compares the shipment and exception collections before and after the action by reference, and records `{ collection, id, before, after, index }` patches. Undo restores `before` only if every affected entity is still identical to `after`. Otherwise the stale history entry is dropped and the user gets a warning, so undo never overwrites newer changes such as a live-mode update. History is never saved, and it never contains UI state.

### 6. Persistence
`OpsProvider` saves domain data, preferences and notifications 300 ms after a change, and flushes on `pagehide`. Saved documents are versioned. `loadState` parses, migrates step by step (`MIGRATIONS[1]` upgrades the pre-release v1 shape), validates structure and references, and falls back to fresh seed data with a visible warning if anything fails. See [DATA_MODEL.md](DATA_MODEL.md).

### 7. URL as state for views
Search, filters, sort, page, selected drawer record and date range are stored in query parameters through `useUrlState` and `useRangeParam`, so views are shareable and survive reloads. Updates use `replace`, so changing a filter doesn't add browser history entries.

### 8. Side effects in controllers
Effects outside React's render cycle are isolated in small components that render nothing: `LiveModeController` runs the live-mode interval and clears it on stop, interval change or unmount, and `AppearanceController` applies the theme and density attributes to `<html>`. `useGlobalShortcuts` registers one keydown listener for the whole app and reads current state through a ref, so the listener never needs to be re-bound.

### 9. Performance
- Route-level code splitting (`React.lazy`) and manual vendor chunks (`react`, `charts`).
- `React.memo` only on components that are expensive or rendered in lists: chart primitives, the data table, KPI tiles, the timeline, activity items and the scorecard.
- `useMemo` for filtering, sorting and analytics. `useCallback` for handlers passed to memoised children.
- Debounced search inputs (250 ms) and debounced persistence (300 ms).

### 10. Accessibility
Skip link, landmark roles, breadcrumb `aria-current`, labelled icon buttons, focus-trapped dialogs that restore focus, Escape to dismiss, `aria-sort` on sortable headers, a tri-state select-all checkbox, a combobox and listbox command palette with `aria-activedescendant`, and colour never used alone (status badges carry text, severity uses signal-bar shapes, KPI deltas use arrows and signs). Every chart has a legend for two or more series, hover tooltips and a table view.

## Chart colour system
The chart palettes are defined in `src/components/charts/chartTheme.js` and chosen per theme rather than flipped automatically. The categorical slots (blue, orange, aqua) were checked with a palette validator against each theme's chart surface:

- **Dark theme** (surface `#101725`): passes lightness, chroma, colour-vision-deficiency separation (ΔE ≥ 12.8) and contrast.
- **Light theme:** two slots are below 3:1 contrast. To compensate, every chart offers a table view and always shows a legend and tooltips.

Status colours (on-time, late, critical) are used only to show state and are always shown with a text label.
