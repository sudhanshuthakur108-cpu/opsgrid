import { describe, expect, it } from 'vitest';
import { generateSeedData } from '../../src/data/generators/generateSeedData';
import { validateDocument } from '../../src/services/storage';
import { ALL_STATUSES, EXCEPTIONAL_STATUSES, LIFECYCLE } from '../../src/data/constants';
import { ANCHOR, seedDataset } from '../fixtures';

describe('seed data', () => {
  const data = seedDataset();

  it('has the required volumes', () => {
    expect(data.shipments).toHaveLength(250);
    expect(data.carriers).toHaveLength(12);
    expect(data.exceptions).toHaveLength(40);
    expect(data.activity.length).toBeGreaterThanOrEqual(100);
  });

  it('is deterministic for the same seed and anchor', () => {
    const again = generateSeedData({ anchor: ANCHOR });
    expect(again).toEqual(data);
    const other = generateSeedData({ anchor: ANCHOR, seed: 7 });
    expect(other.shipments[0].trackingNumber).not.toBe(data.shipments[0].trackingNumber);
  });

  it('is relationally consistent', () => {
    const shipmentIds = new Set(data.shipments.map((s) => s.id));
    const carrierIds = new Set(data.carriers.map((c) => c.id));
    const exceptionIds = new Set(data.exceptions.map((x) => x.id));
    expect(shipmentIds.size).toBe(250);
    expect(new Set(data.shipments.map((s) => s.trackingNumber)).size).toBe(250);
    for (const s of data.shipments) expect(carrierIds.has(s.carrierId)).toBe(true);
    for (const x of data.exceptions) expect(shipmentIds.has(x.shipmentId)).toBe(true);
    for (const a of data.activity) {
      if (a.entityType === 'shipment') expect(shipmentIds.has(a.entityId)).toBe(true);
      if (a.entityType === 'exception') expect(exceptionIds.has(a.entityId)).toBe(true);
      if (a.entityType === 'carrier') expect(carrierIds.has(a.entityId)).toBe(true);
    }
    expect(validateDocument({ data })).toBeNull();
  });

  it('keeps shipment state consistent with its events', () => {
    for (const s of data.shipments) {
      expect(ALL_STATUSES).toContain(s.status);
      const statusEvents = s.events.filter((e) => e.type === 'status');
      expect(statusEvents[0].status).toBe('Created');
      expect(statusEvents.at(-1).status).toBe(s.status);
      const times = s.events.map((e) => e.timestamp);
      expect([...times].sort()).toEqual(times);
      expect(new Date(s.createdAt) <= ANCHOR).toBe(true);
      if (s.status === 'Delivered') expect(s.deliveredAt).toBeTruthy();
      else if (s.status !== 'Returned') expect(s.deliveredAt).toBeNull();
    }
  });

  it('gives every shipment in an exceptional state an open exception, with valid resolution data', () => {
    const open = new Set(data.exceptions.filter((x) => x.status !== 'Resolved').map((x) => x.shipmentId));
    for (const s of data.shipments.filter((sh) => EXCEPTIONAL_STATUSES.includes(sh.status) && sh.status !== 'Returned')) {
      expect(open.has(s.id)).toBe(true);
    }
    for (const x of data.exceptions) {
      expect(x.status === 'Resolved').toBe(Boolean(x.resolvedAt));
      if (x.resolvedAt) expect(new Date(x.resolvedAt) >= new Date(x.createdAt)).toBe(true);
      // History is chronological, starts at creation and never lies in the future.
      const times = x.history.map((h) => h.timestamp);
      expect([...times].sort()).toEqual(times);
      expect(times[0]).toBe(x.createdAt);
      expect(new Date(times.at(-1)) <= ANCHOR).toBe(true);
      expect(x.updatedAt).toBe(times.at(-1));
      expect(Boolean(x.ownerId)).toBe(x.history.some((h) => h.action === 'assigned'));
    }
  });

  it('includes a realistic active pipeline', () => {
    const active = data.shipments.filter((s) => LIFECYCLE.slice(0, 4).includes(s.status) || EXCEPTIONAL_STATUSES.slice(0, 3).includes(s.status));
    expect(active.length).toBeGreaterThan(15);
    expect(data.shipments.some((s) => s.status === 'Delayed')).toBe(true);
  });
});
