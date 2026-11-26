# Context API design

OPSGRID manages global state with the React Context API and `useReducer` only. This document explains how state is shaped, split, updated and consumed.

## State shape

```js
{
  shipments:  Shipment[],         // domain
  exceptions: Exception[],        // domain
  carriers:   Carrier[],          // domain
  activity:   ActivityEntry[],    // domain, newest first, max 1,000
  ui: {
    preferences,                  // persisted
    notifications,                // persisted, max 50
    commandPaletteOpen,           // transient
    shortcutsHelpOpen,            // transient
    live: { running, tick },      // transient
  },
  history: { past: [], future: [] }, // transient, undo/redo patches
  meta: { schemaVersion, seed, generatedAt, sequences: { shipment, exception } },
}
```

## Contexts

| Context | Value | Changes when | Hook |
| --- | --- | --- | --- |
| `ShipmentStateContext` | `{ shipments, byId }` | `state.shipments` changes | `useShipments()`, `useShipment(id)` |
| `ExceptionStateContext` | `{ exceptions, byId, byShipment, openCount }` | `state.exceptions` changes | `useExceptions()` |
| `CarrierStateContext` | `{ carriers, byId }` | `state.carriers` changes | `useCarriers()` |
| `ActivityStateContext` | `ActivityEntry[]` | `state.activity` changes | `useActivity()` |
| `UIStateContext` | `{ ...state.ui, meta }` | UI slice or meta changes | `useUI()`, `usePreferences()` |
| `HistoryStateContext` | `{ canUndo, canRedo, undoLabel, redoLabel, depth }` | history changes | `useHistoryState()` |
| `DispatchContext` | `dispatch` | **never** (identity is stable) | `useOpsDispatch()` |

Every context value is memoised on its source slice. Indexes such as `byId` and `byShipment` are built once per slice change, not once per consumer. Each hook throws a clear error if it is used outside `<OpsProvider>`.

### Why split contexts?
React re-renders every consumer of a context whenever the context value changes. If the whole state were in one context, changing a notification would re-render every table and chart. Two things together prevent that:

1. **Structural sharing in the reducer.** A transition returns new references only for the slices it changed. For example, a status change leaves `state.carriers` as the same object, which the reducer tests assert.
2. **One context per slice.** Consumers subscribe only to the slices they read.

Components that only dispatch (for example a "Delete" button) read `DispatchContext` alone, so they never re-render because of state changes.

## Provider

```jsx
<OpsProvider initialState? storage? persist?>
  <DispatchContext>
    <UIStateContext>
      <HistoryStateContext>
        <CarrierStateContext>
          <ShipmentStateContext>
            <ExceptionStateContext>
              <ActivityStateContext>{children}
```

- `useReducer(appReducer, undefined, init)`: the lazy initializer loads saved state or generates seed data, so it runs once.
- **Persistence effect:** depends only on the persisted slices and is debounced by 300 ms. A `pagehide` listener flushes on unload. Both effects clean up.
- Props exist for testing: `initialState` injects a state, `persist={false}` disables writes, and `storage` lets tests pass in-memory storage.

## AuthContext (separate provider)

Authentication has its own context so that sign-in state never re-renders the operations store, and vice versa.

| Piece | File |
| --- | --- |
| `AuthReducer`: actions `LOGIN_START`, `LOGIN_SUCCESS`, `LOGIN_FAILURE`, `SIGNUP_SUCCESS`, `LOGOUT`, `RESTORE_SESSION`, `CLEAR_ERROR` | `features/auth/context/AuthReducer.js` |
| `AuthProvider` / `AuthContext` | `features/auth/context/AuthContext.jsx` |
| `useAuth()` | `features/auth/hooks/useAuth.js` |
| `authService` adapter (storage, hashing, latency) | `features/auth/services/authService.js` |
| `ProtectedRoute`, `PublicRoute` | `features/auth/routes/` |

State: `{ isAuthenticated, currentUser, session, isLoading, pendingMethod, error, restored, signedOutReason }`.
`useAuth()` exposes that state plus `login()`, `signup()`, `loginWithDemo()`, `logout()` and `clearError()`. The async methods resolve to `{ ok, user | error }`, so a page can show a toast without needing to know how sign-in works.

## Reducer composition

```
appReducer = withHistory(rootReducer)
rootReducer(state, action):
  ctx = createContext(action, state)   // now, nonce → ids, actor, sequences
  switch (action.type):
    shipments/*   → shipmentTransitions
    exceptions/*  → exceptionTransitions
    carriers/*    → carrierTransitions
    live/*, data/*, activity/log → inline
    default       → uiReducer(state.ui)
  return commitSequences(next, ctx)
```

Domain handlers take `(state, ctx, payload)` and return either the same `state` (no-op) or a new one. Returning the same reference matters: it lets `withHistory` skip recording, and it lets React skip re-rendering.

## Atomic business transitions

### Shipment status change (`shipments/statusChange`)
`applyStatusChange` does the following in one reducer step:

1. **Validate:** `getTransition(from, to)`. If the result is `invalid`, or `override` without `confirmed: true`, return the state unchanged.
2. **Update the shipment:** set `status` and `updatedAt`, and set `deliveredAt` if the new status is Delivered.
3. **Append a tracking event** with location, description and actor, plus `override` or `simulated` flags when they apply.
4. **Log activity:** "Status changed from X to Y (confirmed override)".
5. **Create or update an exception.** An exceptional status raises the mapped category, or adds a note if an open exception of that category already exists. **Delivered** auto-resolves any open delay, failed-delivery, address or missing-tracking exceptions. Critical and High exceptions also push a notification.
6. **Persist:** the provider's effect sees the new slice references and saves them.

### Exception resolution (`exceptions/resolve`)
Marks the exception Resolved with `resolvedAt` and notes, appends to its history, logs activity, writes a note on the shipment timeline, sends a success notification, and optionally applies a follow-up shipment status by reusing `applyStatusChange`. All of this happens in one step.

### Other atomic operations
- **Create or import a shipment:** builds the shipment and its initial events, logs activity, and raises exceptions for exceptional imported statuses.
- **Delete shipments:** removes the shipments and cascades to their exceptions, keeping references valid, then logs activity.
- **Reallocate shipments to another carrier:** moves only active shipments, never to a suspended carrier, adds a timeline note to each shipment, and logs one summary activity entry.
- **Live tick:** `planLiveUpdate(shipments, tick, seed)` picks a shipment and target status deterministically, then reuses the status-change transition with actor "Live Simulator" and `simulated: true`.

## Action creators
Components never build action objects by hand:

```js
const dispatch = useOpsDispatch();
dispatch(changeShipmentStatus({ id, to: 'Delayed', note, confirmed: true }));
dispatch(resolveException({ id, notes, followUpStatus: 'In Transit' }));
```

Creators add `meta.nonce`, `meta.timestamp` and, for undoable actions, a human-readable `meta.label` that appears in the Undo tooltip and the command palette.

## Undo / redo
- `UNDOABLE_ACTIONS` lists shipment CRUD, status changes, bulk operations, import, all exception operations and carrier reallocation.
- `withHistory` records reference-diff patches for the `shipments` and `exceptions` collections.
- Undo or redo applies only if every affected entity is still exactly the recorded version. Otherwise the stale entry is dropped and a warning notification is shown.
- Undo and redo add audit entries to the activity log instead of deleting earlier ones.
- `data/reset` clears the history.

## Selectors and memoisation
Derived data is computed with selectors, never stored:

```js
const cohort = useMemo(() => filterByRange(shipments, resolved), [shipments, resolved]);
const kpis   = useMemo(() => computeKpis(cohort, now), [cohort, now]);
```

Selectors are pure functions in `src/services/analytics.js` and are tested directly.
