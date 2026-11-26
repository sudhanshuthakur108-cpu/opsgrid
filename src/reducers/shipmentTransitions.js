import {
  ACTIVITY_TYPE as A,
  ALL_STATUSES,
  PRIORITIES,
  SHIPMENT_STATUS as S,
  STATUS_EXCEPTION_MAP,
  SYSTEM_ACTORS,
} from '../data/constants';
import { getTransition } from '../services/statusRules';
import { formatDate } from '../utils/dates';
import { formatLocation } from '../utils/format';
import { appendActivity, appendNotification, carrierName, findCarrier, findShipment, replaceById } from './helpers';
import { appendShipmentNote, autoResolveOnDelivery, raiseOrUpdateException } from './exceptionTransitions';

const DEFAULT_DESCRIPTIONS = {
  [S.CREATED]: 'Shipment created',
  [S.PICKED_UP]: 'Picked up by carrier',
  [S.IN_TRANSIT]: 'In transit',
  [S.OUT_FOR_DELIVERY]: 'Out for delivery',
  [S.DELIVERED]: 'Delivered',
  [S.DELAYED]: 'Delivery delayed',
  [S.FAILED_DELIVERY]: 'Delivery attempt failed',
  [S.ADDRESS_ISSUE]: 'Address verification required',
  [S.RETURNED]: 'Returned to sender',
};

const defaultLocation = (shipment, status) => {
  if ([S.CREATED, S.PICKED_UP, S.RETURNED].includes(status)) return formatLocation(shipment.origin);
  if ([S.OUT_FOR_DELIVERY, S.DELIVERED, S.FAILED_DELIVERY, S.ADDRESS_ISSUE].includes(status)) return formatLocation(shipment.destination);
  return 'In network';
};

/**
 * The central atomic status transition. In one reducer step it:
 *  1. validates the transition (invalid / unconfirmed overrides are no-ops),
 *  2. updates the shipment,
 *  3. appends a tracking event,
 *  4. logs an activity event,
 *  5. raises / updates an exception for exceptional statuses, or
 *     auto-resolves moot exceptions on delivery.
 * Persistence (6) happens downstream when the provider observes new state.
 */
export function applyStatusChange(state, ctx, { id, to, note = '', location = '', confirmed = false, actor, simulated = false }) {
  const shipment = findShipment(state, id);
  if (!shipment || !ALL_STATUSES.includes(to)) return state;
  const transition = getTransition(shipment.status, to);
  if (transition.kind === 'invalid') return state;
  if (transition.kind === 'override' && !confirmed) return state;

  const who = actor ?? ctx.actor;
  const from = shipment.status;
  const description = note?.trim() || DEFAULT_DESCRIPTIONS[to];
  const event = {
    id: ctx.nextId('EVT'),
    type: 'status',
    status: to,
    location: location?.trim() || defaultLocation(shipment, to),
    description,
    timestamp: ctx.now,
    actor: who,
    ...(simulated ? { simulated: true } : {}),
    ...(transition.kind === 'override' ? { override: true } : {}),
  };
  const updated = {
    ...shipment,
    status: to,
    updatedAt: ctx.now,
    deliveredAt: to === S.DELIVERED ? ctx.now : shipment.deliveredAt,
    events: [...shipment.events, event],
  };

  let next = { ...state, shipments: replaceById(state.shipments, id, () => updated) };
  next = appendActivity(next, ctx, {
    type: A.STATUS_CHANGED,
    entityType: 'shipment',
    entityId: id,
    entityLabel: shipment.trackingNumber,
    description: `Status changed from ${from} to ${to}${transition.kind === 'override' ? ' (confirmed override)' : ''}`,
    actor: who,
  });

  const category = STATUS_EXCEPTION_MAP[to];
  if (category) {
    next = raiseOrUpdateException(next, ctx, { shipment: updated, category, description: `${description} (${shipment.trackingNumber})`, actor: who, auto: true });
  }
  if (to === S.DELIVERED) {
    next = autoResolveOnDelivery(next, ctx, updated);
  }
  return next;
}

/* Create / import --------------------------------------------------- */

function buildShipment(ctx, fields, { status = S.CREATED, actor, source }) {
  const id = ctx.nextShipmentId();
  const created = {
    id: ctx.nextId('EVT'),
    type: 'status',
    status: S.CREATED,
    location: formatLocation(fields.origin),
    description: source === 'import' ? 'Shipment created via CSV import' : 'Shipment created — label generated',
    timestamp: ctx.now,
    actor,
  };
  const events = [created];
  if (status !== S.CREATED) {
    events.push({
      id: ctx.nextId('EVT'),
      type: 'status',
      status,
      location: '',
      description: `Imported with current status ${status}`,
      timestamp: ctx.now,
      actor,
    });
  }
  return {
    id,
    trackingNumber: fields.trackingNumber,
    reference: fields.reference ?? '',
    customer: fields.customer,
    origin: fields.origin,
    destination: fields.destination,
    carrierId: fields.carrierId,
    status,
    priority: fields.priority,
    weightKg: fields.weightKg,
    pieces: fields.pieces,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    estimatedDelivery: fields.estimatedDelivery,
    deliveredAt: status === S.DELIVERED ? ctx.now : null,
    notes: fields.notes ?? '',
    events,
  };
}

const trackingTaken = (state, tracking) => state.shipments.some((s) => s.trackingNumber === tracking);

export function handleCreateShipment(state, ctx, { fields }) {
  if (!fields?.trackingNumber || trackingTaken(state, fields.trackingNumber)) return state;
  if (!findCarrier(state, fields.carrierId) || !PRIORITIES.includes(fields.priority)) return state;
  const shipment = buildShipment(ctx, fields, { actor: ctx.actor, source: 'manual' });
  let next = { ...state, shipments: [...state.shipments, shipment] };
  next = appendActivity(next, ctx, {
    type: A.SHIPMENT_CREATED,
    entityType: 'shipment',
    entityId: shipment.id,
    entityLabel: shipment.trackingNumber,
    description: `Created shipment for ${shipment.customer} (${shipment.origin.city} → ${shipment.destination.city}) with ${carrierName(state, shipment.carrierId)}`,
  });
  return next;
}

export function handleImportShipments(state, ctx, { rows, fileName }) {
  const seen = new Set(state.shipments.map((s) => s.trackingNumber));
  let next = state;
  const created = [];
  for (const row of rows) {
    if (seen.has(row.trackingNumber) || !findCarrier(state, row.carrierId)) continue;
    seen.add(row.trackingNumber);
    const status = ALL_STATUSES.includes(row.status) ? row.status : S.CREATED;
    const shipment = buildShipment(ctx, row, { status, actor: SYSTEM_ACTORS.IMPORTER, source: 'import' });
    created.push(shipment);
  }
  if (!created.length) return state;
  next = { ...next, shipments: [...next.shipments, ...created] };
  for (const s of created) {
    const category = STATUS_EXCEPTION_MAP[s.status];
    if (category) next = raiseOrUpdateException(next, ctx, { shipment: s, category, description: `Imported in status ${s.status} (${s.trackingNumber})`, auto: true });
  }
  next = appendActivity(next, ctx, {
    type: A.DATA_IMPORTED,
    entityType: 'system',
    description: `Imported ${created.length} shipment${created.length === 1 ? '' : 's'} from ${fileName || 'CSV file'}`,
  });
  next = appendNotification(next, ctx, { level: 'success', title: 'Import complete', message: `${created.length} shipments added from ${fileName || 'CSV'}`, link: '/shipments?sort=createdAt:desc' });
  return next;
}

/* Update ------------------------------------------------------------ */

const EDITABLE = ['customer', 'reference', 'origin', 'destination', 'carrierId', 'priority', 'estimatedDelivery', 'weightKg', 'pieces', 'notes', 'trackingNumber'];
const FIELD_LABELS = { customer: 'customer', reference: 'reference', origin: 'origin', destination: 'destination', carrierId: 'carrier', priority: 'priority', estimatedDelivery: 'estimated delivery', weightKg: 'weight', pieces: 'pieces', notes: 'notes', trackingNumber: 'tracking number' };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function handleUpdateShipment(state, ctx, { id, changes }) {
  const shipment = findShipment(state, id);
  if (!shipment) return state;
  const patch = {};
  for (const key of EDITABLE) {
    if (changes[key] !== undefined && !same(changes[key], shipment[key])) patch[key] = changes[key];
  }
  if (patch.trackingNumber && state.shipments.some((s) => s.trackingNumber === patch.trackingNumber && s.id !== id)) return state;
  if (patch.carrierId && !findCarrier(state, patch.carrierId)) return state;
  if (patch.priority && !PRIORITIES.includes(patch.priority)) return state;
  if (!Object.keys(patch).length) return state;

  const events = [...shipment.events];
  if (patch.carrierId) {
    events.push({ id: ctx.nextId('EVT'), type: 'note', status: shipment.status, location: '', description: `Carrier reassigned from ${carrierName(state, shipment.carrierId)} to ${carrierName(state, patch.carrierId)}`, timestamp: ctx.now, actor: ctx.actor });
  }
  if (patch.estimatedDelivery) {
    events.push({ id: ctx.nextId('EVT'), type: 'note', status: shipment.status, location: '', description: `Estimated delivery revised to ${formatDate(patch.estimatedDelivery)}`, timestamp: ctx.now, actor: ctx.actor });
  }
  let next = {
    ...state,
    shipments: replaceById(state.shipments, id, (s) => ({ ...s, ...patch, events, updatedAt: ctx.now })),
  };
  const nonCarrier = Object.keys(patch).filter((k) => k !== 'carrierId');
  if (nonCarrier.length) {
    next = appendActivity(next, ctx, {
      type: A.SHIPMENT_UPDATED,
      entityType: 'shipment',
      entityId: id,
      entityLabel: patch.trackingNumber ?? shipment.trackingNumber,
      description: `Updated ${nonCarrier.map((k) => FIELD_LABELS[k]).join(', ')}`,
    });
  }
  if (patch.carrierId) {
    next = appendActivity(next, ctx, {
      type: A.CARRIER_CHANGED,
      entityType: 'shipment',
      entityId: id,
      entityLabel: shipment.trackingNumber,
      description: `Carrier changed from ${carrierName(state, shipment.carrierId)} to ${carrierName(state, patch.carrierId)}`,
    });
  }
  return next;
}

export function handleBulkUpdate(state, ctx, { ids, changes }) {
  let next = state;
  for (const id of ids) next = handleUpdateShipment(next, ctx, { id, changes });
  return next;
}

/* Delete ------------------------------------------------------------ */

export function handleDeleteShipments(state, ctx, { ids }) {
  const targets = state.shipments.filter((s) => ids.includes(s.id));
  if (!targets.length) return state;
  const idSet = new Set(targets.map((s) => s.id));
  const removedExceptions = state.exceptions.filter((x) => idSet.has(x.shipmentId)).length;
  let next = {
    ...state,
    shipments: state.shipments.filter((s) => !idSet.has(s.id)),
    // Referential integrity: exceptions cannot outlive their shipment.
    exceptions: removedExceptions ? state.exceptions.filter((x) => !idSet.has(x.shipmentId)) : state.exceptions,
  };
  const suffix = removedExceptions ? ` and ${removedExceptions} linked exception${removedExceptions === 1 ? '' : 's'}` : '';
  if (targets.length === 1) {
    const s = targets[0];
    next = appendActivity(next, ctx, { type: A.SHIPMENT_DELETED, entityType: 'shipment', entityId: s.id, entityLabel: s.trackingNumber, description: `Deleted shipment for ${s.customer}${suffix}` });
  } else {
    next = appendActivity(next, ctx, { type: A.SHIPMENT_DELETED, entityType: 'system', description: `Deleted ${targets.length} shipments${suffix}` });
  }
  return next;
}

/* Status / notes ---------------------------------------------------- */

export function handleBulkStatus(state, ctx, { ids, to, confirmed, note }) {
  let next = state;
  for (const id of ids) next = applyStatusChange(next, ctx, { id, to, confirmed, note });
  return next;
}

export function handleAddShipmentNote(state, ctx, { id, note }) {
  const shipment = findShipment(state, id);
  const text = note?.trim();
  if (!shipment || !text) return state;
  let next = appendShipmentNote(state, ctx, id, text);
  next = appendActivity(next, ctx, { type: A.TRACKING_NOTE, entityType: 'shipment', entityId: id, entityLabel: shipment.trackingNumber, description: `Note added: ${text}` });
  return next;
}
