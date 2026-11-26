import { ALL_STATUSES, EXCEPTION_STATUSES } from '../data/constants';
import { SCHEMA_VERSION, createAppState, mergePreferences } from '../reducers/initialState';

export const STORAGE_KEY = 'opsgrid:v-state';

/**
 * Persistence
 * -----------
 * The persisted document is versioned:
 *   { version, savedAt, meta, data: { shipments, exceptions, carriers, activity },
 *     ui: { preferences, notifications } }
 *
 * Transient state (command palette, live-mode running flag, undo history)
 * is never persisted.
 *
 * Migrations upgrade older documents step by step (v1 -> v2 -> ...). If a
 * document is unreadable, fails validation, or comes from a newer schema, it
 * is rejected and the app falls back to fresh seed data with a warning.
 */
export const MIGRATIONS = {
  /**
   * v1 (pre-release) stored domain arrays at the top level, used `eta`
   * instead of `estimatedDelivery`, and exceptions had no history.
   */
  1: (doc) => ({
    version: 2,
    savedAt: doc.savedAt ?? null,
    meta: doc.meta ?? {},
    data: {
      carriers: doc.carriers ?? [],
      activity: doc.activity ?? [],
      shipments: (doc.shipments ?? []).map(({ eta, ...s }) => ({ ...s, estimatedDelivery: s.estimatedDelivery ?? eta })),
      exceptions: (doc.exceptions ?? []).map((x) => ({
        ...x,
        history: x.history ?? [{ id: `${x.id}-H1`, action: 'created', note: x.description ?? '', actor: 'Migration', timestamp: x.createdAt }],
      })),
    },
    ui: { preferences: doc.preferences ?? null, notifications: [] },
  }),
};

export function migrate(doc) {
  let current = doc;
  let guard = 0;
  while (current.version < SCHEMA_VERSION) {
    const step = MIGRATIONS[current.version];
    if (!step || guard++ > 20) throw new Error(`No migration from schema v${current.version}`);
    current = step(current);
  }
  return current;
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;

/** Structural + referential validation. Returns an error message or null. */
export function validateDocument(doc) {
  if (!isObj(doc) || !isObj(doc.data)) return 'Missing data section';
  const { shipments, exceptions, carriers, activity } = doc.data;
  if (![shipments, exceptions, carriers, activity].every(Array.isArray)) return 'Domain collections must be arrays';
  if (!carriers.length) return 'No carriers found';

  const carrierIds = new Set();
  for (const c of carriers) {
    if (!isObj(c) || !isStr(c.id) || !isStr(c.name)) return 'Invalid carrier record';
    carrierIds.add(c.id);
  }
  const shipmentIds = new Set();
  const tracking = new Set();
  for (const s of shipments) {
    if (!isObj(s) || !isStr(s.id) || !isStr(s.trackingNumber)) return 'Invalid shipment record';
    if (shipmentIds.has(s.id)) return `Duplicate shipment id ${s.id}`;
    if (tracking.has(s.trackingNumber)) return `Duplicate tracking number ${s.trackingNumber}`;
    if (!ALL_STATUSES.includes(s.status)) return `Unknown status on ${s.id}`;
    if (!carrierIds.has(s.carrierId)) return `Shipment ${s.id} references unknown carrier`;
    if (!Array.isArray(s.events) || !isObj(s.origin) || !isObj(s.destination)) return `Malformed shipment ${s.id}`;
    if (!isStr(s.createdAt) || !isStr(s.estimatedDelivery)) return `Missing dates on ${s.id}`;
    shipmentIds.add(s.id);
    tracking.add(s.trackingNumber);
  }
  for (const x of exceptions) {
    if (!isObj(x) || !isStr(x.id) || !shipmentIds.has(x.shipmentId)) return 'Exception references unknown shipment';
    if (!EXCEPTION_STATUSES.includes(x.status)) return `Invalid exception status on ${x.id}`;
    if ((x.status === 'Resolved') !== Boolean(x.resolvedAt)) return `Resolution timestamp mismatch on ${x.id}`;
    if (!Array.isArray(x.history)) return `Missing history on ${x.id}`;
  }
  for (const a of activity) {
    if (!isObj(a) || !isStr(a.id) || !isStr(a.type) || !isStr(a.timestamp)) return 'Invalid activity record';
  }
  return null;
}

export function serializeState(state) {
  return {
    version: SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    meta: state.meta,
    data: {
      shipments: state.shipments,
      exceptions: state.exceptions,
      carriers: state.carriers,
      activity: state.activity,
    },
    ui: { preferences: state.ui.preferences, notifications: state.ui.notifications },
  };
}

const getStorage = (storage) => {
  if (storage) return storage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null; // Access can throw in privacy modes.
  }
};

export function saveState(state, storage) {
  const store = getStorage(storage);
  if (!store) return { ok: false, error: 'Storage unavailable' };
  try {
    const json = JSON.stringify(serializeState(state));
    store.setItem(STORAGE_KEY, json);
    return { ok: true, bytes: json.length };
  } catch (err) {
    return { ok: false, error: err?.name === 'QuotaExceededError' ? 'Storage quota exceeded' : String(err?.message ?? err) };
  }
}

/**
 * Load persisted state.
 * Returns { status: 'empty' | 'loaded' | 'migrated' | 'invalid', state?, error? }.
 */
export function loadState(storage) {
  const store = getStorage(storage);
  if (!store) return { status: 'empty' };
  let raw;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch (err) {
    return { status: 'invalid', error: String(err?.message ?? err) };
  }
  if (!raw) return { status: 'empty' };

  let doc;
  try {
    doc = JSON.parse(raw);
  } catch {
    return { status: 'invalid', error: 'Stored data is not valid JSON' };
  }
  if (!isObj(doc) || typeof doc.version !== 'number') return { status: 'invalid', error: 'Missing schema version' };
  if (doc.version > SCHEMA_VERSION) return { status: 'invalid', error: `Stored schema v${doc.version} is newer than supported v${SCHEMA_VERSION}` };

  let migrated = false;
  try {
    if (doc.version < SCHEMA_VERSION) {
      doc = migrate(doc);
      migrated = true;
    }
  } catch (err) {
    return { status: 'invalid', error: String(err?.message ?? err) };
  }

  const problem = validateDocument(doc);
  if (problem) return { status: 'invalid', error: problem };

  const state = createAppState(
    { ...doc.data, meta: doc.meta },
    {
      preferences: mergePreferences(doc.ui?.preferences),
      notifications: Array.isArray(doc.ui?.notifications) ? doc.ui.notifications : [],
    },
  );
  return { status: migrated ? 'migrated' : 'loaded', state };
}

export function clearState(storage) {
  const store = getStorage(storage);
  try {
    store?.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function storageSize(storage) {
  const store = getStorage(storage);
  try {
    return store?.getItem(STORAGE_KEY)?.length ?? 0;
  } catch {
    return 0;
  }
}
