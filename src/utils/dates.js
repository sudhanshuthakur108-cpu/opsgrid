import {
  addDays,
  differenceInCalendarDays,
  differenceInMinutes,
  eachDayOfInterval,
  eachWeekOfInterval,
  endOfDay,
  format,
  formatDistanceToNowStrict,
  isValid,
  parseISO,
  startOfDay,
  startOfWeek,
  subDays,
} from 'date-fns';
import { DATE_PRESETS } from '../data/constants';

/**
 * Timezone strategy
 * -----------------
 * All timestamps are stored as ISO-8601 UTC strings (Date#toISOString). Every
 * comparison converts them back to absolute instants (Date objects), so
 * comparisons are timezone-independent. Calendar bucketing ("per day",
 * "last 7 days") uses the viewer's local timezone through date-fns
 * startOfDay/endOfDay, which is what an operations user expects to see.
 */

export const toDate = (value) => {
  if (value instanceof Date) return value;
  if (typeof value !== 'string' || !value) return null;
  const d = parseISO(value);
  return isValid(d) ? d : null;
};

export const toTime = (value) => toDate(value)?.getTime() ?? NaN;

export const isValidIso = (value) => toDate(value) !== null;

/** Parse "YYYY-MM-DD" as a local calendar date (end of business day 17:00). */
export function parseDateInput(value, hour = 17) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return null;
  const [y, m, d] = value.trim().split('-').map(Number);
  const date = new Date(y, m - 1, d, hour, 0, 0, 0);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

/** Date -> "YYYY-MM-DD" in local time (for <input type="date">). */
export const toDateInput = (value) => {
  const d = toDate(value);
  return d ? format(d, 'yyyy-MM-dd') : '';
};

export const formatDate = (value, pattern = 'MMM d, yyyy') => {
  const d = toDate(value);
  return d ? format(d, pattern) : '—';
};

export const formatDateTime = (value) => formatDate(value, 'MMM d, yyyy · HH:mm');
export const formatTime = (value) => formatDate(value, 'HH:mm');

export const formatRelative = (value, now = new Date()) => {
  const d = toDate(value);
  if (!d) return '—';
  const mins = differenceInMinutes(now, d);
  if (mins >= 0 && mins < 1) return 'just now';
  return formatDistanceToNowStrict(d, { addSuffix: true });
};

/**
 * Resolve a range descriptor into absolute bounds.
 * `range` is { preset } or { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' }.
 * Returns { from: Date|null, to: Date, days, label }.
 */
export function resolveRange(range, now = new Date()) {
  if (range?.from && range?.to) {
    const from = parseDateInput(range.from);
    const to = parseDateInput(range.to);
    if (from && to && from <= to) {
      return {
        key: 'custom',
        from: startOfDay(from),
        to: endOfDay(to),
        days: differenceInCalendarDays(to, from) + 1,
        label: `${format(from, 'MMM d')} – ${format(to, 'MMM d, yyyy')}`,
      };
    }
  }
  const preset = DATE_PRESETS.find((p) => p.key === range?.preset) ?? DATE_PRESETS[2];
  if (preset.days === null) {
    return { key: preset.key, from: null, to: endOfDay(now), days: null, label: preset.description };
  }
  return {
    key: preset.key,
    from: startOfDay(subDays(now, preset.days - 1)),
    to: endOfDay(now),
    days: preset.days,
    label: preset.description,
  };
}

/** The equally long period immediately before `resolved`. Null for "all time". */
export function previousRange(resolved) {
  if (!resolved?.from || !resolved.days) return null;
  const to = endOfDay(subDays(resolved.from, 1));
  const from = startOfDay(subDays(resolved.from, resolved.days));
  return { key: 'previous', from, to, days: resolved.days, label: 'Previous period' };
}

export const inRange = (value, resolved) => {
  const t = toTime(value);
  if (Number.isNaN(t)) return false;
  if (resolved.from && t < resolved.from.getTime()) return false;
  return t <= resolved.to.getTime();
};

/**
 * Build ordered time buckets covering the range. Daily up to 45 days,
 * weekly beyond (weeks start Monday).
 */
export function buildBuckets(from, to) {
  if (!from || !to || from > to) return { granularity: 'day', buckets: [] };
  const span = differenceInCalendarDays(to, from) + 1;
  if (span <= 45) {
    return {
      granularity: 'day',
      buckets: eachDayOfInterval({ start: from, end: to }).map((d) => ({
        key: format(d, 'yyyy-MM-dd'),
        start: startOfDay(d),
        end: endOfDay(d),
        label: format(d, 'MMM d'),
      })),
    };
  }
  return {
    granularity: 'week',
    buckets: eachWeekOfInterval({ start: from, end: to }, { weekStartsOn: 1 }).map((d) => {
      const start = startOfWeek(d, { weekStartsOn: 1 });
      return {
        key: format(start, 'yyyy-MM-dd'),
        start,
        end: endOfDay(addDays(start, 6)),
        label: `Wk ${format(start, 'MMM d')}`,
      };
    }),
  };
}

export const bucketKeyFor = (value, granularity) => {
  const d = toDate(value);
  if (!d) return null;
  const start = granularity === 'week' ? startOfWeek(d, { weekStartsOn: 1 }) : startOfDay(d);
  return format(start, 'yyyy-MM-dd');
};

export { addDays, subDays, startOfDay, endOfDay };
