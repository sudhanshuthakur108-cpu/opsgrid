import { toCSV } from '../../services/csv';
import { formatDate } from '../../utils/dates';

const pct = (v) => (v === null || v === undefined ? '' : (v * 100).toFixed(1));
const num = (v, d = 2) => (v === null || v === undefined ? '' : Number(v).toFixed(d));

/**
 * Build a multi-section CSV report from already-derived analytics, so the
 * export always matches what the workspace shows.
 */
export function buildAnalyticsReport({ resolved, previous, current, prev, carriers, volume, delay, durations }) {
  const period = resolved.from ? `${formatDate(resolved.from)} – ${formatDate(resolved.to)}` : `All time to ${formatDate(resolved.to)}`;
  const sections = [];

  sections.push(toCSV(['OPSGRID analytics report'], [[`Period: ${period}`], [`Generated: ${new Date().toISOString()}`], ['Cohort: shipments created within the period']]));

  const metrics = [
    ['Total shipments', 'total', (v) => v],
    ['Delivered', 'delivered', (v) => v],
    ['In transit', 'inTransit', (v) => v],
    ['Delayed', 'delayed', (v) => v],
    ['Overdue (active, past ETA)', 'overdue', (v) => v],
    ['Returned', 'returned', (v) => v],
    ['On-time rate %', 'onTimeRate', pct],
    ['Delivery success rate %', 'successRate', pct],
    ['Average delivery duration (days)', 'avgDeliveryDays', (v) => num(v)],
  ];
  sections.push(
    toCSV(
      ['Metric', 'Current period', previous ? 'Previous period' : ''],
      metrics.map(([label, key, fmt]) => [label, fmt(current[key]) ?? '', prev ? fmt(prev[key]) ?? '' : '']),
    ),
  );

  sections.push(
    toCSV(
      ['Carrier', 'Code', 'Status', 'Shipments', 'Active', 'Delivered', 'On-time %', 'Success %', 'Avg transit (days)', 'Open exceptions'],
      carriers.map((c) => [c.name, c.code, c.status, c.total, c.active, c.delivered, pct(c.onTimeRate), pct(c.successRate), num(c.avgDeliveryDays), c.exceptionsOpen]),
    ),
  );

  sections.push(toCSV([volume.granularity === 'day' ? 'Day' : 'Week starting', 'Created', 'Delivered'], volume.data.map((r) => [r.key, r.created, r.delivered])));
  sections.push(toCSV(['Lateness bucket', 'Delivered shipments', 'Active overdue shipments'], delay.map((r) => [r.label, r.delivered, r.overdue])));
  sections.push(toCSV(['Priority', 'Delivered shipments', 'Avg delivery duration (days)'], durations.map((r) => [r.priority, r.count, num(r.avgDays)])));

  return sections.join('\r\n\r\n');
}
