# Data model

All timestamps are ISO-8601 UTC strings (from `Date#toISOString`). Comparisons convert them back to absolute instants, so they give the same result in any timezone. Calendar bucketing ("per day", "last 7 days") uses the viewer's local timezone through date-fns `startOfDay` and `endOfDay`.

## Entities

### Shipment
```js
{
  id: 'SHP-000123',            // stable, sequential
  trackingNumber: 'OG4815162342', // unique; 'OG' + 10 digits (imports allow 8–20 [A-Z0-9])
  reference: 'PO-48213',
  customer: 'Halcyon Outfitters',
  origin:      { city, region, country },   // country = ISO-3166 alpha-2
  destination: { city, region, country },
  carrierId: 'CAR-04',         // must reference an existing carrier
  status: 'In Transit',        // see lifecycle below
  priority: 'Low' | 'Standard' | 'High' | 'Critical',
  weightKg: 74.1,
  pieces: 14,
  createdAt, updatedAt,
  estimatedDelivery,           // 17:00 local on the ETA date
  deliveredAt: null | ISO,     // set when the shipment becomes Delivered
  notes: '',
  events: TrackingEvent[],     // chronological
}
```

### Tracking event
```js
{ id, type: 'status' | 'scan' | 'note' | 'exception', status, location, description,
  timestamp, actor, simulated?: true, override?: true }
```
Only `type: 'status'` events change the shipment's status. The status-history view lists these events.

### Exception
```js
{
  id: 'EXC-0007',
  shipmentId: 'SHP-000123',     // must reference an existing shipment
  category: 'Delivery Delayed' | 'Failed Delivery' | 'Address Verification'
          | 'Missing Tracking Update' | 'Damaged Shipment' | 'Returned Shipment',
  severity: 'Low' | 'Medium' | 'High' | 'Critical',
  status: 'Open' | 'Investigating' | 'Resolved',
  title, description,
  ownerId: 'OWN-03' | null,     // operations owner
  createdAt, updatedAt,
  resolvedAt: null | ISO,       // set if and only if status === 'Resolved'
  resolutionNotes: '',
  history: [{ id, action: 'created'|'assigned'|'status'|'updated'|'note'|'resolved'|'reopened', note, actor, timestamp }],
}
```

### Carrier
```js
{ id: 'CAR-06', name, code: 'SMG', mode: 'Ground'|'Express'|'Air'|'Rail'|'Ocean',
  status: 'Active' | 'Probation' | 'Suspended', hq, slaDays, weeklyCapacity,
  contractSince, regions: [], contact: { name, email, phone }, notes }
```
All carrier performance figures (on-time rate, success rate, average transit, allocation share, open exceptions) are **computed from shipments**, not stored on the carrier.

### Activity entry
```js
{ id, type: 'shipment.status_changed' | …, entityType: 'shipment'|'exception'|'carrier'|'system',
  entityId, entityLabel, description, timestamp, actor }
```
The log is append-only. If an entry refers to an entity that has since been deleted, the entry is kept but shown without a link.

## Shipment lifecycle and business rules

```mermaid
stateDiagram-v2
  [*] --> Created
  Created --> PickedUp: normal
  PickedUp --> InTransit: normal
  InTransit --> OutForDelivery: normal
  OutForDelivery --> Delivered: normal
  InTransit --> Delayed: override
  OutForDelivery --> FailedDelivery: override
  InTransit --> AddressIssue: override
  Delayed --> InTransit: recovery
  Delayed --> OutForDelivery: recovery
  FailedDelivery --> OutForDelivery: re-attempt
  AddressIssue --> InTransit: recovery
  FailedDelivery --> Returned: override
  Delivered --> Returned: override (confirmed)
  Returned --> [*]
  Delivered --> [*]
```

- Lifecycle steps and recoveries are **normal** transitions.
- Entering an exceptional state, skipping steps, or returning a delivered shipment are **overrides**. They need an explicit confirmation, and the tracking event is marked `override`.
- **Invalid** transitions are never applied. These include moving backwards in the lifecycle, any move out of Returned, and Delivered moving back to an earlier lifecycle state.
- The full matrix is in `src/services/statusRules.js`.

Exception rules:

- Delayed, Failed Delivery, Address Issue and Returned each raise their mapped exception category.
- There is at most one open exception per (shipment, category). A repeated trigger adds a note to the existing exception.
- Delivery auto-resolves open delay, failed-delivery, address and missing-tracking exceptions. Damage and return exceptions are left open.
- Default severity is the category baseline, raised by shipment priority (High +1, Critical +2) and capped at Critical.
- Resolving requires notes of at least 10 characters. Reopening clears `resolvedAt`.

## Seed data

`generateSeedData({ seed = 20261, anchor = new Date() })` in `src/data/generators` is deterministic for a given (seed, anchor) pair. It uses a mulberry32 PRNG and produces:

| Collection | Count | Notes |
| --- | --- | --- |
| Carriers | 12 | Fictional names. 10 Active, 1 Probation, 1 Suspended. Hidden per-carrier performance profiles drive the outcomes. |
| Shipments | 250 | 60-day window with mild growth (about 4 per day), 24 cities in the US, Canada and Mexico, 28 fictional customers, and weighted priorities. |
| Exceptions | 40 | Every shipment currently Delayed, Failed or Address Issue has an open exception. Also covers stalled scans (missing tracking), damage claims, and resolved historical incidents. |
| Activity | about 600 | Shipment creation, recent status changes, the full exception lifecycle and carrier status changes. |

Each shipment follows a scenario: on-time, late, disrupted, failed attempt, address issue, returned or stalled. The generator plans the full event list for that scenario and then cuts it off at the anchor time. As a result, the current status, `deliveredAt`, the event history and the exceptions are always consistent. `tests/unit/seed.test.js` checks counts, determinism, referential integrity, event ordering and exception chronology.

## Persistence schema

| Version | Shape |
| --- | --- |
| v1 (pre-release) | Arrays at the top level, `shipment.eta`, exceptions without `history`, top-level `preferences`. |
| **v2 (current)** | `{ version: 2, savedAt, meta, data: { shipments, exceptions, carriers, activity }, ui: { preferences, notifications } }` |

`loadState` works as follows:

1. Parse the JSON. If it is invalid, use a fresh seed and show a warning.
2. Reject any version newer than the supported one.
3. Migrate step by step (`MIGRATIONS[1]` turns v1 into v2).
4. Validate structure and references: unique ids and tracking numbers, known statuses, carrier and shipment references, and `resolvedAt` present if and only if the exception is Resolved.
5. Merge saved preferences over the defaults, so preference keys added later get sensible values.

Transient state (command palette, live-mode running flag, undo history) is never saved. Write failures, such as `QuotaExceededError`, are reported rather than thrown.
