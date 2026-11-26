import { describe, expect, it } from 'vitest';
import {
  carrierPerformance,
  computeKpis,
  delayDistribution,
  durationByPriority,
  filterByRange,
  performanceSeries,
  statusDistribution,
  volumeComparison,
  volumeSeries,
} from '../../src/services/analytics';
import { previousRange, resolveRange } from '../../src/utils/dates';
import { makeShipment, seedDataset } from '../fixtures';

const NOW = new Date('2026-11-26T12:00:00Z');
const delivered = (id, created, eta, deliveredAt, extra = {}) =>
  makeShipment(id, { trackingNumber: `T${id}`, status: 'Delivered', createdAt: created, estimatedDelivery: eta, deliveredAt, ...extra });

describe('KPI calculations', () => {
  const sample = [
    delivered('A', '2026-11-01T00:00:00Z', '2026-11-04T00:00:00Z', '2026-11-03T00:00:00Z'), // on time, 2 days
    delivered('B', '2026-11-01T00:00:00Z', '2026-11-04T00:00:00Z', '2026-11-05T00:00:00Z'), // late, 4 days
    makeShipment('C', { trackingNumber: 'TC', status: 'In Transit', estimatedDelivery: '2026-11-20T00:00:00Z' }), // overdue
    makeShipment('D', { trackingNumber: 'TD', status: 'Delayed' }),
    makeShipment('E', { trackingNumber: 'TE', status: 'Returned' }),
    makeShipment('F', { trackingNumber: 'TF', status: 'Failed Delivery' }),
  ];

  it('derives counts and rates from shipment records', () => {
    const k = computeKpis(sample, NOW);
    expect(k.total).toBe(6);
    expect(k.delivered).toBe(2);
    expect(k.inTransit).toBe(1);
    expect(k.delayed).toBe(1);
    expect(k.onTimeRate).toBe(0.5);
    // Delivered ÷ (Delivered + Failed + Returned) = 2 / 4
    expect(k.successRate).toBe(0.5);
    expect(k.avgDeliveryDays).toBe(3);
    expect(k.overdue).toBeGreaterThanOrEqual(1);
  });

  it('returns null rates (not 0) when there is nothing to measure', () => {
    const k = computeKpis([], NOW);
    expect(k.onTimeRate).toBeNull();
    expect(k.successRate).toBeNull();
    expect(k.avgDeliveryDays).toBeNull();
  });

  it('distributes statuses, lateness and durations consistently', () => {
    const statuses = statusDistribution(sample);
    expect(statuses.reduce((s, d) => s + d.count, 0)).toBe(sample.length);
    const delay = delayDistribution(sample, NOW);
    expect(delay.find((d) => d.key === 'ontime').delivered).toBe(1);
    // Exactly one day late falls in the (0, 1] bucket
    expect(delay.find((d) => d.key === 'lt1').delivered).toBe(1);
    expect(delay.reduce((s, d) => s + d.overdue, 0)).toBeGreaterThanOrEqual(1);
    const durations = durationByPriority(sample);
    expect(durations.find((d) => d.priority === 'Standard').avgDays).toBe(3);
  });
});

describe('range-aware series', () => {
  const data = seedDataset();
  const range = resolveRange({ preset: '30d' }, NOW);

  it('volume series totals equal the cohort size', () => {
    const series = volumeSeries(data.shipments, range);
    const created = series.data.reduce((s, r) => s + r.created, 0);
    expect(series.granularity).toBe('day');
    expect(series.data).toHaveLength(30);
    expect(created).toBe(filterByRange(data.shipments, range).length);
  });

  it('performance series only counts deliveries inside the range', () => {
    const perf = performanceSeries(data.shipments, range);
    const counted = perf.data.reduce((s, r) => s + r.onTime + r.late, 0);
    const expected = data.shipments.filter((s) => s.status === 'Delivered' && new Date(s.deliveredAt) >= range.from && new Date(s.deliveredAt) <= range.to).length;
    expect(counted).toBe(expected);
  });

  it('uses weekly buckets for long ranges', () => {
    expect(volumeSeries(data.shipments, resolveRange({ preset: '90d' }, NOW)).granularity).toBe('week');
  });

  it('compares equal-length adjacent periods', () => {
    const prev = previousRange(range);
    expect(prev.days).toBe(30);
    expect(prev.to.getTime()).toBeLessThan(range.from.getTime());
    const rows = volumeComparison(data.shipments, range, prev);
    expect(rows).toHaveLength(30);
    expect(rows.reduce((s, r) => s + r.current, 0)).toBe(filterByRange(data.shipments, range).length);
    expect(rows.reduce((s, r) => s + r.previous, 0)).toBe(filterByRange(data.shipments, prev).length);
  });

  it('carrier performance covers every shipment exactly once', () => {
    const rows = carrierPerformance(data.shipments, data.carriers, data.exceptions);
    expect(rows).toHaveLength(12);
    expect(rows.reduce((s, r) => s + r.total, 0)).toBe(data.shipments.length);
    for (const r of rows) {
      if (r.onTimeRate !== null) expect(r.onTimeRate).toBeGreaterThanOrEqual(0);
      if (r.onTimeRate !== null) expect(r.onTimeRate).toBeLessThanOrEqual(1);
    }
  });
});
