export const formatNumber = (n) => (n === null || n === undefined || Number.isNaN(n) ? '—' : new Intl.NumberFormat('en-US').format(n));

/** Ratios are 0..1 or null (null = no denominator — shown as an em dash, never 0%). */
export const formatPercent = (ratio, digits = 1) =>
  ratio === null || ratio === undefined || Number.isNaN(ratio) ? '—' : `${(ratio * 100).toFixed(digits)}%`;

export const formatDays = (days, digits = 1) =>
  days === null || days === undefined || Number.isNaN(days) ? '—' : `${days.toFixed(digits)} d`;

export const formatWeight = (kg) => (kg === null || kg === undefined ? '—' : `${formatNumber(Math.round(kg * 10) / 10)} kg`);

export const formatLocation = (loc) => (loc ? `${loc.city}, ${loc.region}` : '—');
export const formatLocationFull = (loc) => (loc ? `${loc.city}, ${loc.region}, ${loc.country}` : '—');

/** Signed delta between two values; percentage-point delta for ratios. */
export function formatDelta(current, previous, { ratio = false } = {}) {
  if (current === null || previous === null || current === undefined || previous === undefined) return null;
  if (ratio) {
    const pts = (current - previous) * 100;
    return { value: pts, label: `${pts >= 0 ? '+' : ''}${pts.toFixed(1)} pts` };
  }
  if (previous === 0) return current === 0 ? { value: 0, label: '0%' } : null;
  const pct = ((current - previous) / previous) * 100;
  return { value: pct, label: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%` };
}

export const pluralize = (n, word, plural = `${word}s`) => `${formatNumber(n)} ${n === 1 ? word : plural}`;

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || '?';

export const slugStatus = (s = '') => s.toLowerCase().replace(/[^a-z]+/g, '-');
