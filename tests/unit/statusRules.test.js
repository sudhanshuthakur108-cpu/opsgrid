import { describe, expect, it } from 'vitest';
import { availableTransitions, canTransition, getTransition, nextLifecycleStatus } from '../../src/services/statusRules';
import { ALL_STATUSES, LIFECYCLE, SHIPMENT_STATUS as S } from '../../src/data/constants';

describe('shipment status transition rules', () => {
  it('allows each happy-path lifecycle step without confirmation', () => {
    for (let i = 0; i < LIFECYCLE.length - 1; i += 1) {
      expect(getTransition(LIFECYCLE[i], LIFECYCLE[i + 1]).kind).toBe('normal');
    }
  });

  it('requires confirmation to enter exceptional states or skip steps', () => {
    expect(getTransition(S.IN_TRANSIT, S.DELAYED).kind).toBe('override');
    expect(getTransition(S.OUT_FOR_DELIVERY, S.FAILED_DELIVERY).kind).toBe('override');
    expect(getTransition(S.CREATED, S.IN_TRANSIT).kind).toBe('override');
    expect(canTransition(S.IN_TRANSIT, S.DELAYED)).toBe(false);
    expect(canTransition(S.IN_TRANSIT, S.DELAYED, { confirmed: true })).toBe(true);
  });

  it('never lets a delivered shipment return to an earlier lifecycle state', () => {
    for (const to of [S.CREATED, S.PICKED_UP, S.IN_TRANSIT, S.OUT_FOR_DELIVERY]) {
      const t = getTransition(S.DELIVERED, to);
      expect(t.kind).toBe('invalid');
      expect(t.reason).toMatch(/cannot move back/i);
      expect(canTransition(S.DELIVERED, to, { confirmed: true })).toBe(false);
    }
    // ...but a confirmed return is permitted
    expect(getTransition(S.DELIVERED, S.RETURNED).kind).toBe('override');
  });

  it('treats Returned as terminal and rejects backwards moves', () => {
    for (const to of ALL_STATUSES) expect(getTransition(S.RETURNED, to).kind).toBe('invalid');
    expect(getTransition(S.IN_TRANSIT, S.CREATED).kind).toBe('invalid');
    expect(getTransition(S.IN_TRANSIT, S.IN_TRANSIT).kind).toBe('invalid');
  });

  it('allows recovery from exceptional states', () => {
    expect(getTransition(S.DELAYED, S.IN_TRANSIT).kind).toBe('normal');
    expect(getTransition(S.FAILED_DELIVERY, S.OUT_FOR_DELIVERY).kind).toBe('normal');
    expect(getTransition(S.ADDRESS_ISSUE, S.OUT_FOR_DELIVERY).kind).toBe('normal');
  });

  it('exposes available transitions and the next lifecycle step', () => {
    expect(availableTransitions(S.CREATED).normal).toEqual([S.PICKED_UP]);
    expect(nextLifecycleStatus(S.OUT_FOR_DELIVERY)).toBe(S.DELIVERED);
    expect(nextLifecycleStatus(S.DELIVERED)).toBeNull();
  });
});
