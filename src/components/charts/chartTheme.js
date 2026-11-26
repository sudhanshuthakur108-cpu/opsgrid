import { useMemo } from 'react';
import { useResolvedTheme } from '../../hooks/useResolvedTheme';

/**
 * Chart palettes, selected per theme (not auto-flipped).
 * Categorical slots are used in fixed order and were validated with the
 * dataviz palette validator against each theme's chart surface:
 *   dark  (#101725): lightness band, chroma, CVD ΔE ≥ 12.8, contrast ≥ 3:1 — all pass
 *   light (#ffffff): all pass; slots 2–3 are < 3:1 contrast, so every chart
 *                    ships a legend, tooltips and a table view as relief.
 * Status colours (on-time / late / critical) are reserved for state and are
 * always paired with a text label in legends and tooltips.
 */
const THEMES = {
  dark: {
    series: ['#338ced', '#e76624', '#00a888'],
    previous: '#6b7a90',
    good: '#22c55e',
    warning: '#f59e0b',
    critical: '#ef4444',
    grid: '#1e2a3d',
    axis: '#34455f',
    tick: '#8593a8',
    surface: '#101725',
    cursor: 'rgba(148, 163, 184, 0.08)',
  },
  light: {
    series: ['#257de0', '#f47230', '#00b894'],
    previous: '#94a3b8',
    good: '#16a34a',
    warning: '#d97706',
    critical: '#dc2626',
    grid: '#e7ebf1',
    axis: '#c3cddb',
    tick: '#5b6b80',
    surface: '#ffffff',
    cursor: 'rgba(15, 23, 42, 0.05)',
  },
};

export const STATUS_COLORS = {
  dark: {
    Created: '#8593a8',
    'Picked Up': '#38bdf8',
    'In Transit': '#3b82f6',
    'Out for Delivery': '#22d3ee',
    Delivered: '#22c55e',
    Delayed: '#f59e0b',
    'Failed Delivery': '#ef4444',
    'Address Issue': '#fb923c',
    Returned: '#a78bfa',
  },
  light: {
    Created: '#64748b',
    'Picked Up': '#0284c7',
    'In Transit': '#2563eb',
    'Out for Delivery': '#0891b2',
    Delivered: '#16a34a',
    Delayed: '#d97706',
    'Failed Delivery': '#dc2626',
    'Address Issue': '#ea580c',
    Returned: '#7c3aed',
  },
};

export function useChartTheme() {
  const mode = useResolvedTheme();
  return useMemo(() => ({ ...THEMES[mode], status: STATUS_COLORS[mode], mode }), [mode]);
}
