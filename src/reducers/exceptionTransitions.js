import {
  ACTIVITY_TYPE as A,
  AUTO_RESOLVE_ON_DELIVERY,
  EXCEPTION_CATEGORIES,
  EXCEPTION_STATUS as ES,
  OPS_OWNERS,
  SEVERITIES,
  SYSTEM_ACTORS,
  ownerName,
} from '../data/constants';
import { notificationLevelFor, severityFor } from '../services/exceptionRules';
import { validateResolution } from '../services/validation';
import { appendActivity, appendNotification, findException, findShipment, replaceById } from './helpers';

const isOpen = (x) => x.status !== ES.RESOLVED;

const historyEntry = (ctx, action, note, actor) => ({ id: ctx.nextId('HIS'), action, note, actor: actor ?? ctx.actor, timestamp: ctx.now });

/** Append a non-status note event to a shipment's tracking timeline. */
export function appendShipmentNote(state, ctx, shipmentId, description, { actor, type = 'note' } = {}) {
  return {
    ...state,
    shipments: replaceById(state.shipments, shipmentId, (s) => ({
      ...s,
      updatedAt: ctx.now,
      events: [
        ...s.events,
        { id: ctx.nextId('EVT'), type, status: s.status, location: '', description, timestamp: ctx.now, actor: actor ?? ctx.actor },
      ],
    })),
  };
}

/**
 * Raise a new exception for a shipment, or — when an open exception of the
 * same category already exists — append to it instead of duplicating.
 */
export function raiseOrUpdateException(state, ctx, { shipment, category, severity, description, ownerId = null, actor, auto = false }) {
  const existing = state.exceptions.find((x) => x.shipmentId === shipment.id && x.category === category && isOpen(x));
  if (existing) {
    const note = auto ? `Re-triggered by status change: ${description}` : description;
    return {
      ...state,
      exceptions: replaceById(state.exceptions, existing.id, (x) => ({
        ...x,
        updatedAt: ctx.now,
        history: [...x.history, historyEntry(ctx, 'note', note, actor)],
      })),
    };
  }

  const id = ctx.nextExceptionId();
  const sev = severity ?? severityFor(category, shipment.priority);
  const history = [historyEntry(ctx, 'created', description, auto ? SYSTEM_ACTORS.SYSTEM : actor)];
  if (ownerId) history.push(historyEntry(ctx, 'assigned', `Assigned to ${ownerName(ownerId)}`, actor));
  const exception = {
    id,
    shipmentId: shipment.id,
    category,
    severity: sev,
    status: ES.OPEN,
    title: `${category} — ${shipment.trackingNumber}`,
    description,
    ownerId,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    resolvedAt: null,
    resolutionNotes: '',
    history,
  };

  let next = { ...state, exceptions: [...state.exceptions, exception] };
  next = appendActivity(next, ctx, {
    type: A.EXCEPTION_CREATED,
    entityType: 'exception',
    entityId: id,
    entityLabel: id,
    description: `${sev} ${category.toLowerCase()} raised for ${shipment.trackingNumber}`,
    actor: auto ? SYSTEM_ACTORS.SYSTEM : actor,
  });
  next = appendNotification(next, ctx, {
    level: notificationLevelFor(sev),
    title: `${sev} exception: ${category}`,
    message: `${shipment.trackingNumber} · ${shipment.customer}`,
    link: `/exceptions?selected=${id}`,
  });
  return next;
}

/** When a shipment is delivered, close exceptions that delivery makes moot. */
export function autoResolveOnDelivery(state, ctx, shipment) {
  const targets = state.exceptions.filter(
    (x) => x.shipmentId === shipment.id && isOpen(x) && AUTO_RESOLVE_ON_DELIVERY.includes(x.category),
  );
  if (!targets.length) return state;
  const note = 'Auto-resolved: shipment delivered.';
  let next = {
    ...state,
    exceptions: state.exceptions.map((x) =>
      targets.includes(x)
        ? {
            ...x,
            status: ES.RESOLVED,
            resolvedAt: ctx.now,
            resolutionNotes: note,
            updatedAt: ctx.now,
            history: [...x.history, historyEntry(ctx, 'resolved', note, SYSTEM_ACTORS.SYSTEM)],
          }
        : x,
    ),
  };
  for (const x of targets) {
    next = appendActivity(next, ctx, {
      type: A.EXCEPTION_RESOLVED,
      entityType: 'exception',
      entityId: x.id,
      entityLabel: x.id,
      description: `Auto-resolved ${x.category.toLowerCase()} — ${shipment.trackingNumber} delivered`,
      actor: SYSTEM_ACTORS.SYSTEM,
    });
  }
  return next;
}

/* Reducer handlers -------------------------------------------------- */

export function handleCreateException(state, ctx, { shipmentId, category, severity, description, ownerId }) {
  const shipment = findShipment(state, shipmentId);
  if (!shipment || !EXCEPTION_CATEGORIES.includes(category) || !SEVERITIES.includes(severity)) return state;
  if (!description || description.trim().length < 10) return state;
  let next = raiseOrUpdateException(state, ctx, { shipment, category, severity, description: description.trim(), ownerId, actor: ctx.actor });
  next = appendShipmentNote(next, ctx, shipment.id, `Exception reported: ${category}`, { type: 'exception' });
  return next;
}

export function handleAssignException(state, ctx, { id, ownerId }) {
  const x = findException(state, id);
  if (!x || x.ownerId === ownerId || x.status === ES.RESOLVED) return state;
  if (ownerId !== null && !OPS_OWNERS.some((o) => o.id === ownerId)) return state;
  const note = ownerId ? `Assigned to ${ownerName(ownerId)}` : 'Unassigned';
  let next = {
    ...state,
    exceptions: replaceById(state.exceptions, id, (e) => ({
      ...e,
      ownerId,
      updatedAt: ctx.now,
      history: [...e.history, historyEntry(ctx, 'assigned', note)],
    })),
  };
  next = appendActivity(next, ctx, { type: A.EXCEPTION_ASSIGNED, entityType: 'exception', entityId: id, entityLabel: id, description: `${id} ${note.toLowerCase()}` });
  return next;
}

/** Open <-> Investigating. Resolution has its own transition. */
export function handleSetExceptionStatus(state, ctx, { id, status }) {
  const x = findException(state, id);
  if (!x || x.status === status || x.status === ES.RESOLVED) return state;
  if (![ES.OPEN, ES.INVESTIGATING].includes(status)) return state;
  let next = {
    ...state,
    exceptions: replaceById(state.exceptions, id, (e) => ({
      ...e,
      status,
      updatedAt: ctx.now,
      history: [...e.history, historyEntry(ctx, 'status', `Status changed to ${status}`)],
    })),
  };
  next = appendActivity(next, ctx, { type: A.EXCEPTION_UPDATED, entityType: 'exception', entityId: id, entityLabel: id, description: `${id} moved from ${x.status} to ${status}` });
  return next;
}

export function handleUpdateException(state, ctx, { id, changes }) {
  const x = findException(state, id);
  if (!x || x.status === ES.RESOLVED) return state;
  const patch = {};
  if (changes.severity && SEVERITIES.includes(changes.severity) && changes.severity !== x.severity) patch.severity = changes.severity;
  if (!Object.keys(patch).length) return state;
  let next = {
    ...state,
    exceptions: replaceById(state.exceptions, id, (e) => ({
      ...e,
      ...patch,
      updatedAt: ctx.now,
      history: [...e.history, historyEntry(ctx, 'updated', `Severity changed from ${x.severity} to ${patch.severity}`)],
    })),
  };
  next = appendActivity(next, ctx, { type: A.EXCEPTION_UPDATED, entityType: 'exception', entityId: id, entityLabel: id, description: `${id} severity changed from ${x.severity} to ${patch.severity}` });
  return next;
}

export function handleAddExceptionNote(state, ctx, { id, note }) {
  const x = findException(state, id);
  const text = note?.trim();
  if (!x || !text) return state;
  return {
    ...state,
    exceptions: replaceById(state.exceptions, id, (e) => ({
      ...e,
      updatedAt: ctx.now,
      history: [...e.history, historyEntry(ctx, 'note', text)],
    })),
  };
}

/**
 * Resolve an exception. Atomically:
 *  1. marks it Resolved with timestamp + notes, 2. appends history,
 *  3. logs activity, 4. writes a note on the shipment timeline,
 *  5. optionally applies a follow-up shipment status change.
 */
export function handleResolveException(state, ctx, { id, notes, followUpStatus, confirmed }, applyStatusChange) {
  const x = findException(state, id);
  if (!x || x.status === ES.RESOLVED || validateResolution(notes)) return state;
  const text = notes.trim();
  let next = {
    ...state,
    exceptions: replaceById(state.exceptions, id, (e) => ({
      ...e,
      status: ES.RESOLVED,
      resolvedAt: ctx.now,
      resolutionNotes: text,
      updatedAt: ctx.now,
      history: [...e.history, historyEntry(ctx, 'resolved', text)],
    })),
  };
  next = appendActivity(next, ctx, { type: A.EXCEPTION_RESOLVED, entityType: 'exception', entityId: id, entityLabel: id, description: `Resolved ${x.category.toLowerCase()}: ${text}` });
  next = appendShipmentNote(next, ctx, x.shipmentId, `Exception ${id} resolved — ${text}`, { type: 'exception' });
  next = appendNotification(next, ctx, { level: 'success', title: `${id} resolved`, message: x.category, link: `/exceptions?selected=${id}` });
  if (followUpStatus) {
    next = applyStatusChange(next, ctx, { id: x.shipmentId, to: followUpStatus, note: `Follow-up to ${id} resolution`, confirmed });
  }
  return next;
}

export function handleReopenException(state, ctx, { id, reason }) {
  const x = findException(state, id);
  const text = reason?.trim();
  if (!x || x.status !== ES.RESOLVED || !text) return state;
  let next = {
    ...state,
    exceptions: replaceById(state.exceptions, id, (e) => ({
      ...e,
      status: ES.OPEN,
      resolvedAt: null,
      updatedAt: ctx.now,
      history: [...e.history, historyEntry(ctx, 'reopened', text)],
    })),
  };
  next = appendActivity(next, ctx, { type: A.EXCEPTION_REOPENED, entityType: 'exception', entityId: id, entityLabel: id, description: `${id} reopened: ${text}` });
  return next;
}
