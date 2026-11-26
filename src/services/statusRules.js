import { LIFECYCLE, SHIPMENT_STATUS as S } from '../data/constants';

/**
 * Shipment status transition rules.
 *
 *  kind: 'normal'   — regular lifecycle step or recovery, no confirmation
 *        'override' — allowed, but the user must confirm (skipping steps,
 *                     entering an exceptional state, reversing a delivery)
 *        'invalid'  — never allowed
 */
const NORMAL = {
  [S.CREATED]: [S.PICKED_UP],
  [S.PICKED_UP]: [S.IN_TRANSIT],
  [S.IN_TRANSIT]: [S.OUT_FOR_DELIVERY],
  [S.OUT_FOR_DELIVERY]: [S.DELIVERED],
  // Recovery paths out of exceptional states
  [S.DELAYED]: [S.IN_TRANSIT, S.OUT_FOR_DELIVERY],
  [S.FAILED_DELIVERY]: [S.OUT_FOR_DELIVERY],
  [S.ADDRESS_ISSUE]: [S.IN_TRANSIT, S.OUT_FOR_DELIVERY],
  [S.DELIVERED]: [],
  [S.RETURNED]: [],
};

const OVERRIDE = {
  [S.CREATED]: [S.IN_TRANSIT, S.DELAYED, S.ADDRESS_ISSUE],
  [S.PICKED_UP]: [S.OUT_FOR_DELIVERY, S.DELAYED, S.ADDRESS_ISSUE],
  [S.IN_TRANSIT]: [S.DELIVERED, S.DELAYED, S.ADDRESS_ISSUE, S.RETURNED],
  [S.OUT_FOR_DELIVERY]: [S.FAILED_DELIVERY, S.DELAYED, S.ADDRESS_ISSUE],
  [S.DELAYED]: [S.DELIVERED, S.RETURNED],
  [S.FAILED_DELIVERY]: [S.DELIVERED, S.ADDRESS_ISSUE, S.RETURNED],
  [S.ADDRESS_ISSUE]: [S.DELIVERED, S.RETURNED],
  // A delivered shipment may only move forward into a return — never back
  // into an earlier lifecycle state.
  [S.DELIVERED]: [S.RETURNED],
  [S.RETURNED]: [],
};

const REASONS = {
  same: 'Shipment is already in this status.',
  terminalReturned: 'Returned shipments are closed and cannot change status.',
  deliveredBackwards: 'Delivered shipments cannot move back to an earlier lifecycle state.',
  backwards: 'Shipments cannot move backwards in the lifecycle.',
  unknown: 'Unknown status.',
  notAllowed: 'This transition is not permitted.',
};

export function getTransition(from, to) {
  if (!(from in NORMAL) || !(to in NORMAL)) return { kind: 'invalid', reason: REASONS.unknown };
  if (from === to) return { kind: 'invalid', reason: REASONS.same };
  if (NORMAL[from].includes(to)) return { kind: 'normal', reason: null };
  if (OVERRIDE[from].includes(to)) {
    let reason = 'This is an exceptional status change and requires confirmation.';
    if (from === S.DELIVERED) reason = 'Reversing a delivered shipment into a return requires confirmation.';
    else if (LIFECYCLE.includes(to) && LIFECYCLE.includes(from)) reason = 'Skipping lifecycle steps requires confirmation.';
    return { kind: 'override', reason };
  }
  if (from === S.RETURNED) return { kind: 'invalid', reason: REASONS.terminalReturned };
  if (from === S.DELIVERED) return { kind: 'invalid', reason: REASONS.deliveredBackwards };
  if (LIFECYCLE.indexOf(to) > -1 && LIFECYCLE.indexOf(from) > LIFECYCLE.indexOf(to)) {
    return { kind: 'invalid', reason: REASONS.backwards };
  }
  return { kind: 'invalid', reason: REASONS.notAllowed };
}

export const canTransition = (from, to, { confirmed = false } = {}) => {
  const t = getTransition(from, to);
  return t.kind === 'normal' || (t.kind === 'override' && confirmed);
};

/** All statuses reachable from `from`, grouped by kind. */
export function availableTransitions(from) {
  return {
    normal: NORMAL[from] ?? [],
    override: OVERRIDE[from] ?? [],
  };
}

/** Next step on the happy path (used by the live simulator). */
export const nextLifecycleStatus = (status) => NORMAL[status]?.[0] ?? null;
