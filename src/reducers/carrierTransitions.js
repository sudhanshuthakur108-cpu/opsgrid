import { ACTIVITY_TYPE as A, CARRIER_STATUSES, isActiveStatus } from '../data/constants';
import { appendActivity, appendNotification, carrierName, findCarrier, replaceById } from './helpers';

export function handleSetCarrierStatus(state, ctx, { id, status, reason }) {
  const carrier = findCarrier(state, id);
  if (!carrier || carrier.status === status || !CARRIER_STATUSES.includes(status)) return state;
  let next = { ...state, carriers: replaceById(state.carriers, id, (c) => ({ ...c, status })) };
  const why = reason?.trim() ? ` — ${reason.trim()}` : '';
  next = appendActivity(next, ctx, {
    type: A.CARRIER_STATUS_CHANGED,
    entityType: 'carrier',
    entityId: id,
    entityLabel: carrier.name,
    description: `${carrier.name} status changed from ${carrier.status} to ${status}${why}`,
  });
  if (status === 'Suspended') {
    const active = state.shipments.filter((s) => s.carrierId === id && isActiveStatus(s.status)).length;
    next = appendNotification(next, ctx, {
      level: 'warning',
      title: `${carrier.name} suspended`,
      message: active ? `${active} active shipments still allocated — consider reallocating.` : 'No active shipments affected.',
      link: `/carriers?carrier=${id}`,
    });
  }
  return next;
}

/** Move active shipments from one carrier to another. */
export function handleReallocate(state, ctx, { fromId, toId, shipmentIds }) {
  const to = findCarrier(state, toId);
  if (!to || to.status === 'Suspended' || fromId === toId) return state;
  const ids = new Set(shipmentIds);
  const moved = [];
  const shipments = state.shipments.map((s) => {
    if (!ids.has(s.id) || s.carrierId !== fromId || !isActiveStatus(s.status)) return s;
    moved.push(s);
    return {
      ...s,
      carrierId: toId,
      updatedAt: ctx.now,
      events: [
        ...s.events,
        { id: ctx.nextId('EVT'), type: 'note', status: s.status, location: '', description: `Carrier reassigned from ${carrierName(state, fromId)} to ${to.name}`, timestamp: ctx.now, actor: ctx.actor },
      ],
    };
  });
  if (!moved.length) return state;
  let next = { ...state, shipments };
  next = appendActivity(next, ctx, {
    type: A.SHIPMENTS_REALLOCATED,
    entityType: 'carrier',
    entityId: toId,
    entityLabel: to.name,
    description: `Reallocated ${moved.length} active shipment${moved.length === 1 ? '' : 's'} from ${carrierName(state, fromId)} to ${to.name}`,
  });
  return next;
}
