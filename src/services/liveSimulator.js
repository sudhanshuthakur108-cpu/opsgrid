import { SHIPMENT_STATUS as S, isActiveStatus } from '../data/constants';
import { createRandom, hashString } from '../utils/random';
import { nextLifecycleStatus } from './statusRules';

/**
 * Deterministic live-mode step.
 *
 * Given the current shipments and a tick number, pick one active shipment and
 * the status it moves to. The same (shipments, tick, seed) always produces the
 * same update, so a demo session can be reproduced. The result is applied via
 * the regular atomic status transition, flagged as simulated.
 */
export function planLiveUpdate(shipments, tick, seed = 1) {
  const active = shipments.filter((s) => isActiveStatus(s.status)).sort((a, b) => (a.id < b.id ? -1 : 1));
  if (!active.length) return null;
  const rand = createRandom((hashString(String(seed)) + tick * 7919) >>> 0);
  const shipment = active[rand.int(0, active.length - 1)];
  const roll = rand.next();

  let to;
  switch (shipment.status) {
    case S.IN_TRANSIT:
      to = roll < 0.12 ? S.DELAYED : S.OUT_FOR_DELIVERY;
      break;
    case S.OUT_FOR_DELIVERY:
      to = roll < 0.08 ? S.FAILED_DELIVERY : S.DELIVERED;
      break;
    case S.DELAYED:
    case S.ADDRESS_ISSUE:
      to = S.IN_TRANSIT;
      break;
    case S.FAILED_DELIVERY:
      to = S.OUT_FOR_DELIVERY;
      break;
    default:
      to = nextLifecycleStatus(shipment.status);
  }
  if (!to) return null;
  const notes = {
    [S.DELAYED]: 'Simulated: missed linehaul connection',
    [S.FAILED_DELIVERY]: 'Simulated: consignee unavailable',
    [S.DELIVERED]: 'Simulated: delivered — signed by consignee',
  };
  return { id: shipment.id, to, note: notes[to] ?? `Simulated scan: ${to}` };
}
