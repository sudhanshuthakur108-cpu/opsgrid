import { DASHBOARD_WIDGETS, DEFAULT_VISIBLE_COLUMNS } from '../data/constants';

export const SCHEMA_VERSION = 2;

export const DEFAULT_PREFERENCES = Object.freeze({
  profile: { name: 'Alex Morgan', role: 'Operations Manager', email: 'alex.morgan@opsgrid.example' },
  theme: 'dark',
  density: 'comfortable',
  sidebarCollapsed: false,
  reduceMotion: false,
  table: { pageSize: 25, visibleColumns: DEFAULT_VISIBLE_COLUMNS },
  dashboard: {
    defaultRange: '30d',
    widgets: Object.fromEntries(DASHBOARD_WIDGETS.map((w) => [w.key, true])),
  },
  notifications: { critical: true, warning: true, success: true, info: true },
  live: { intervalMs: 4000 },
});

export const createUIState = (preferences = DEFAULT_PREFERENCES, notifications = []) => ({
  preferences,
  notifications,
  commandPaletteOpen: false,
  shortcutsHelpOpen: false,
  live: { running: false, tick: 0 },
});

export const emptyHistory = () => ({ past: [], future: [] });

const maxSeq = (list, prefix) =>
  list.reduce((m, x) => {
    const match = new RegExp(`^${prefix}-(\\d+)$`).exec(x.id);
    return match ? Math.max(m, Number(match[1])) : m;
  }, 0);

/** Build the full application state from a dataset (seed or persisted). */
export function createAppState(dataset, { preferences = DEFAULT_PREFERENCES, notifications = [] } = {}) {
  return {
    shipments: dataset.shipments,
    exceptions: dataset.exceptions,
    carriers: dataset.carriers,
    activity: dataset.activity,
    ui: createUIState(preferences, notifications),
    history: emptyHistory(),
    meta: {
      schemaVersion: SCHEMA_VERSION,
      seed: dataset.meta?.seed ?? null,
      generatedAt: dataset.meta?.generatedAt ?? null,
      sequences: dataset.meta?.sequences ?? {
        shipment: maxSeq(dataset.shipments, 'SHP'),
        exception: maxSeq(dataset.exceptions, 'EXC'),
      },
    },
  };
}

/** Merge stored preferences over defaults so new preference keys get sane values. */
export function mergePreferences(stored) {
  const d = DEFAULT_PREFERENCES;
  if (!stored || typeof stored !== 'object') return d;
  return {
    ...d,
    ...stored,
    profile: { ...d.profile, ...(stored.profile ?? {}) },
    table: { ...d.table, ...(stored.table ?? {}) },
    dashboard: {
      ...d.dashboard,
      ...(stored.dashboard ?? {}),
      widgets: { ...d.dashboard.widgets, ...(stored.dashboard?.widgets ?? {}) },
    },
    notifications: { ...d.notifications, ...(stored.notifications ?? {}) },
    live: { ...d.live, ...(stored.live ?? {}) },
  };
}
