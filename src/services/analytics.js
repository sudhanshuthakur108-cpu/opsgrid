import {
  ALL_STATUSES,
  EXCEPTION_STATUS,
  IN_TRANSIT_STATUSES,
  PRIORITIES,
  SHIPMENT_STATUS as S,
  isActiveStatus,
} from '../data/constants';
import { differenceInCalendarDays } from 'date-fns';
import { bucketKeyFor, buildBuckets, inRange, startOfDay, toTime } from '../utils/dates';

/**
 * Derived analytics. Everything here is a pure function of the shipment /
 * exception / carrier collections — nothing is stored in global state.
 *
 * Metric definitions (also surfaced as tooltips in the UI):
 *  - Cohort: shipments *created* inside the selected range.
 *  - On-time rate: delivered shipments whose deliveredAt <= estimatedDelivery,
 *    divided by delivered shipments. Null when nothing was delivered.
 *  - Delivery success rate: Delivered ÷ (Delivered + Failed Delivery + Returned),
 *    i.e. of shipments that reached a delivery outcome, the share delivered.
 *  - Average delivery duration: mean(deliveredAt − createdAt) in days.
 * Rates return null (rendered "—") instead of 0 when the denominator is 0.
 */

const DAY_MS = 86400000;
const ratio = (num, den) => (den > 0 ? num / den : null);
const mean = (values) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null);

export function isOnTime(s) {
  if (!s.deliveredAt || s.status !== S.DELIVERED) return null;
  return toTime(s.deliveredAt) <= toTime(s.estimatedDelivery);
}

export const deliveryDurationDays = (s) =>
  s.deliveredAt && s.status === S.DELIVERED ? (toTime(s.deliveredAt) - toTime(s.createdAt)) / DAY_MS : null;

/** Days late (positive) for delivered shipments; null otherwise. */
export const daysLate = (s) =>
  s.deliveredAt && s.status === S.DELIVERED ? (toTime(s.deliveredAt) - toTime(s.estimatedDelivery)) / DAY_MS : null;

export const isOverdue = (s, now = new Date()) => isActiveStatus(s.status) && toTime(s.estimatedDelivery) < now.getTime();

export const filterByRange = (shipments, resolved, field = 'createdAt') =>
  resolved.from ? shipments.filter((s) => inRange(s[field], resolved)) : shipments.filter((s) => toTime(s[field]) <= resolved.to.getTime());

export function computeKpis(shipments, now = new Date()) {
  let delivered = 0;
  let onTime = 0;
  let inTransit = 0;
  let delayed = 0;
  let failed = 0;
  let returned = 0;
  let addressIssues = 0;
  let overdue = 0;
  let created = 0;
  const durations = [];
  for (const s of shipments) {
    if (s.status === S.DELIVERED) {
      delivered += 1;
      if (isOnTime(s)) onTime += 1;
      const d = deliveryDurationDays(s);
      if (d !== null) durations.push(d);
    }
    if (IN_TRANSIT_STATUSES.includes(s.status)) inTransit += 1;
    if (s.status === S.CREATED) created += 1;
    if (s.status === S.DELAYED) delayed += 1;
    if (s.status === S.FAILED_DELIVERY) failed += 1;
    if (s.status === S.RETURNED) returned += 1;
    if (s.status === S.ADDRESS_ISSUE) addressIssues += 1;
    if (isOverdue(s, now)) overdue += 1;
  }
  return {
    total: shipments.length,
    created,
    inTransit,
    delivered,
    delayed,
    failed,
    returned,
    addressIssues,
    overdue,
    active: shipments.filter((s) => isActiveStatus(s.status)).length,
    onTimeDelivered: onTime,
    lateDelivered: delivered - onTime,
    onTimeRate: ratio(onTime, delivered),
    successRate: ratio(delivered, delivered + failed + returned),
    avgDeliveryDays: mean(durations),
  };
}

/** Effective bounds for charting: "all time" starts at the earliest shipment. */
function chartBounds(shipments, resolved) {
  if (resolved.from) return { from: resolved.from, to: resolved.to };
  const min = shipments.reduce((m, s) => Math.min(m, toTime(s.createdAt)), Infinity);
  return { from: Number.isFinite(min) ? startOfDay(new Date(min)) : resolved.to, to: resolved.to };
}

/** Created vs delivered per time bucket. */
export function volumeSeries(shipments, resolved) {
  const { from, to } = chartBounds(shipments, resolved);
  const { granularity, buckets } = buildBuckets(from, to);
  const map = new Map(buckets.map((b) => [b.key, { key: b.key, label: b.label, created: 0, delivered: 0, exceptions: 0 }]));
  for (const s of shipments) {
    const ck = bucketKeyFor(s.createdAt, granularity);
    if (map.has(ck) && inRange(s.createdAt, { from, to })) map.get(ck).created += 1;
    if (s.status === S.DELIVERED && s.deliveredAt && inRange(s.deliveredAt, { from, to })) {
      const dk = bucketKeyFor(s.deliveredAt, granularity);
      if (map.has(dk)) map.get(dk).delivered += 1;
    }
  }
  return { granularity, data: [...map.values()] };
}

/** On-time vs late deliveries per bucket (by delivery date). */
export function performanceSeries(shipments, resolved) {
  const { from, to } = chartBounds(shipments, resolved);
  const { granularity, buckets } = buildBuckets(from, to);
  const map = new Map(buckets.map((b) => [b.key, { key: b.key, label: b.label, onTime: 0, late: 0, onTimeRate: null }]));
  for (const s of shipments) {
    if (s.status !== S.DELIVERED || !s.deliveredAt || !inRange(s.deliveredAt, { from, to })) continue;
    const row = map.get(bucketKeyFor(s.deliveredAt, granularity));
    if (!row) continue;
    if (isOnTime(s)) row.onTime += 1;
    else row.late += 1;
  }
  const data = [...map.values()].map((r) => ({ ...r, onTimeRate: ratio(r.onTime, r.onTime + r.late) }));
  return { granularity, data };
}

export function statusDistribution(shipments) {
  const counts = Object.fromEntries(ALL_STATUSES.map((st) => [st, 0]));
  for (const s of shipments) counts[s.status] += 1;
  return ALL_STATUSES.map((status) => ({ status, count: counts[status] })).filter((d) => d.count > 0);
}

export function carrierPerformance(shipments, carriers, exceptions = []) {
  const byCarrier = new Map(carriers.map((c) => [c.id, []]));
  for (const s of shipments) byCarrier.get(s.carrierId)?.push(s);
  const shipmentCarrier = new Map(shipments.map((s) => [s.id, s.carrierId]));
  const openExceptions = new Map();
  for (const x of exceptions) {
    if (x.status === EXCEPTION_STATUS.RESOLVED) continue;
    const cid = shipmentCarrier.get(x.shipmentId);
    if (cid) openExceptions.set(cid, (openExceptions.get(cid) ?? 0) + 1);
  }
  const totalActive = shipments.filter((s) => isActiveStatus(s.status)).length;
  return carriers.map((c) => {
    const list = byCarrier.get(c.id) ?? [];
    const k = computeKpis(list);
    return {
      carrierId: c.id,
      name: c.name,
      code: c.code,
      mode: c.mode,
      status: c.status,
      total: list.length,
      active: k.active,
      delivered: k.delivered,
      onTimeRate: k.onTimeRate,
      successRate: k.successRate,
      avgDeliveryDays: k.avgDeliveryDays,
      exceptionsOpen: openExceptions.get(c.id) ?? 0,
      allocationShare: ratio(k.active, totalActive),
      slaDays: c.slaDays,
    };
  });
}

export const DELAY_BUCKETS = [
  { key: 'ontime', label: 'On time', min: -Infinity, max: 0 },
  { key: 'lt1', label: '≤ 1 day late', min: 0, max: 1 },
  { key: '1to2', label: '1–2 days', min: 1, max: 2 },
  { key: '2to4', label: '2–4 days', min: 2, max: 4 },
  { key: 'gt4', label: '4+ days', min: 4, max: Infinity },
];

/** Lateness histogram: delivered shipments by days late, plus active shipments by days overdue. */
export function delayDistribution(shipments, now = new Date()) {
  const rows = DELAY_BUCKETS.map((b) => ({ key: b.key, label: b.label, delivered: 0, overdue: 0 }));
  const place = (days, field) => {
    const i = DELAY_BUCKETS.findIndex((b) => days > b.min && days <= b.max);
    if (i >= 0) rows[i][field] += 1;
  };
  for (const s of shipments) {
    const late = daysLate(s);
    if (late !== null) place(late, 'delivered');
    else if (isOverdue(s, now)) place((now.getTime() - toTime(s.estimatedDelivery)) / DAY_MS, 'overdue');
  }
  return rows;
}

export function durationByPriority(shipments) {
  return PRIORITIES.map((priority) => {
    const values = shipments.filter((s) => s.priority === priority).map(deliveryDurationDays).filter((v) => v !== null);
    return { priority, avgDays: mean(values), count: values.length };
  });
}

/** Current vs previous equal-length period, cohorted by creation date. */
export function comparePeriods(shipments, current, previous, now = new Date()) {
  const cur = computeKpis(filterByRange(shipments, current), now);
  const prev = previous ? computeKpis(filterByRange(shipments, previous), now) : null;
  return { current: cur, previous: prev };
}

/** Day-index aligned created counts for current vs previous period (overlay chart). */
export function volumeComparison(shipments, current, previous) {
  if (!current.from || !previous) return [];
  const days = current.days;
  const rows = Array.from({ length: days }, (_, i) => ({ day: i + 1, current: 0, previous: 0 }));
  for (const s of shipments) {
    const t = toTime(s.createdAt);
    if (t >= current.from.getTime() && t <= current.to.getTime()) {
      const i = differenceInCalendarDays(new Date(t), current.from); // DST-safe
      if (rows[i]) rows[i].current += 1;
    } else if (t >= previous.from.getTime() && t <= previous.to.getTime()) {
      const i = differenceInCalendarDays(new Date(t), previous.from);
      if (rows[i]) rows[i].previous += 1;
    }
  }
  return rows;
}

export function exceptionSummary(exceptions) {
  const open = exceptions.filter((x) => x.status !== EXCEPTION_STATUS.RESOLVED);
  return {
    total: exceptions.length,
    open: open.length,
    investigating: open.filter((x) => x.status === EXCEPTION_STATUS.INVESTIGATING).length,
    unassigned: open.filter((x) => !x.ownerId).length,
    critical: open.filter((x) => x.severity === 'Critical').length,
    high: open.filter((x) => x.severity === 'High').length,
    resolved: exceptions.length - open.length,
  };
}
