import { padId } from '../utils/ids';

export const MAX_ACTIVITY = 1000;
export const MAX_NOTIFICATIONS = 50;

/**
 * Per-action reducer context. Derives every id and timestamp an action needs
 * from its meta, so a reducer invocation is a pure function of (state, action).
 */
export function createContext(action, state) {
  const nonce = action.meta?.nonce ?? 'X';
  const now = action.meta?.timestamp ?? new Date(0).toISOString();
  let n = 0;
  const seq = { ...(state.meta?.sequences ?? { shipment: 0, exception: 0 }) };
  return {
    now,
    nonce,
    actor: action.payload?.actor ?? state.ui?.preferences?.profile?.name ?? 'Operator',
    nextId(prefix) {
      n += 1;
      return `${prefix}-${nonce}-${n}`;
    },
    /** Human-readable sequential ids for primary entities. */
    nextShipmentId() {
      seq.shipment += 1;
      return padId('SHP', seq.shipment, 6);
    },
    nextExceptionId() {
      seq.exception += 1;
      return padId('EXC', seq.exception, 4);
    },
    sequences: () => seq,
  };
}

/** Persist sequence counters advanced during this action. */
export const commitSequences = (state, ctx) => {
  const seq = ctx.sequences();
  const prev = state.meta?.sequences;
  if (prev && prev.shipment === seq.shipment && prev.exception === seq.exception) return state;
  return { ...state, meta: { ...state.meta, sequences: seq } };
};

/** Replace one item by id; returns the same array when nothing matched. */
export function replaceById(list, id, updater) {
  let changed = false;
  const next = list.map((item) => {
    if (item.id !== id) return item;
    const updated = updater(item);
    if (updated !== item) changed = true;
    return updated;
  });
  return changed ? next : list;
}

export function appendActivity(state, ctx, entry) {
  const item = {
    id: ctx.nextId('ACT'),
    type: entry.type,
    entityType: entry.entityType ?? 'system',
    entityId: entry.entityId ?? null,
    entityLabel: entry.entityLabel ?? null,
    description: entry.description,
    timestamp: ctx.now,
    actor: entry.actor ?? ctx.actor,
  };
  return { ...state, activity: [item, ...state.activity].slice(0, MAX_ACTIVITY) };
}

/** Add a notification to the center, honouring the user's level preferences. */
export function appendNotification(state, ctx, { level = 'info', title, message = '', link = null }) {
  const prefs = state.ui.preferences.notifications ?? {};
  if (prefs[level] === false) return state;
  const item = { id: ctx.nextId('NTF'), level, title, message, link, timestamp: ctx.now, read: false };
  return {
    ...state,
    ui: { ...state.ui, notifications: [item, ...state.ui.notifications].slice(0, MAX_NOTIFICATIONS) },
  };
}

export const findShipment = (state, id) => state.shipments.find((s) => s.id === id) ?? null;
export const findException = (state, id) => state.exceptions.find((e) => e.id === id) ?? null;
export const findCarrier = (state, id) => state.carriers.find((c) => c.id === id) ?? null;
export const carrierName = (state, id) => findCarrier(state, id)?.name ?? 'Unknown carrier';
