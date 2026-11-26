import { describe, expect, it } from 'vitest';
import { STORAGE_KEY, loadState, migrate, saveState, serializeState, validateDocument } from '../../src/services/storage';
import { SCHEMA_VERSION } from '../../src/reducers/initialState';
import { initializeState } from '../../src/context/OpsProvider';
import { seededState } from '../fixtures';

// Deep copy so tests that corrupt a document never touch the shared fixture.
const docOf = (state) => JSON.parse(JSON.stringify(serializeState(state)));

const memoryStorage = () => {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    raw: store,
  };
};

describe('persistence', () => {
  it('round-trips domain state and preferences, excluding transient UI and history', () => {
    const storage = memoryStorage();
    const state = seededState();
    const modified = { ...state, ui: { ...state.ui, commandPaletteOpen: true, live: { running: true, tick: 9 }, preferences: { ...state.ui.preferences, theme: 'light' } }, history: { past: [{ label: 'x', patches: [] }], future: [] } };
    expect(saveState(modified, storage).ok).toBe(true);

    const loaded = loadState(storage);
    expect(loaded.status).toBe('loaded');
    expect(loaded.state.shipments).toEqual(state.shipments);
    expect(loaded.state.exceptions).toEqual(state.exceptions);
    expect(loaded.state.ui.preferences.theme).toBe('light');
    expect(loaded.state.ui.commandPaletteOpen).toBe(false);
    expect(loaded.state.ui.live.running).toBe(false);
    expect(loaded.state.history.past).toHaveLength(0);
  });

  it('reports empty storage', () => {
    expect(loadState(memoryStorage()).status).toBe('empty');
  });

  it('rejects corrupt JSON, newer schemas and referentially broken data', () => {
    const s1 = memoryStorage();
    s1.setItem(STORAGE_KEY, '{not json');
    expect(loadState(s1)).toMatchObject({ status: 'invalid' });

    const s2 = memoryStorage();
    s2.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VERSION + 1, data: {} }));
    expect(loadState(s2).error).toMatch(/newer/);

    const doc = docOf(seededState());
    doc.data.shipments[0] = { ...doc.data.shipments[0], carrierId: 'CAR-404' };
    const s3 = memoryStorage();
    s3.setItem(STORAGE_KEY, JSON.stringify(doc));
    expect(loadState(s3).error).toMatch(/unknown carrier/);
  });

  it('validates exception resolution timestamps', () => {
    const doc = docOf(seededState());
    const i = doc.data.exceptions.findIndex((x) => x.status === 'Resolved');
    doc.data.exceptions[i] = { ...doc.data.exceptions[i], resolvedAt: null };
    expect(validateDocument(doc)).toMatch(/Resolution timestamp/);
  });

  it('migrates a v1 document to the current schema', () => {
    const state = seededState();
    const v1 = {
      version: 1,
      shipments: state.shipments.map(({ estimatedDelivery, ...s }) => ({ ...s, eta: estimatedDelivery })),
      exceptions: state.exceptions.map(({ history, ...x }) => x),
      carriers: state.carriers,
      activity: state.activity,
      preferences: { theme: 'light' },
    };
    const migrated = migrate(v1);
    expect(migrated.version).toBe(SCHEMA_VERSION);
    expect(migrated.data.shipments[0].estimatedDelivery).toBe(state.shipments[0].estimatedDelivery);
    expect(migrated.data.exceptions[0].history).toHaveLength(1);

    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify(v1));
    const loaded = loadState(storage);
    expect(loaded.status).toBe('migrated');
    expect(loaded.state.ui.preferences.theme).toBe('light');
    // Missing preference keys are filled with defaults
    expect(loaded.state.ui.preferences.table.pageSize).toBe(25);
  });

  it('falls back to seed data with a warning when storage is invalid', () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, 'garbage');
    const state = initializeState(storage);
    expect(state.shipments).toHaveLength(250);
    expect(state.ui.notifications[0]).toMatchObject({ level: 'warning', title: 'Stored data could not be loaded' });
  });

  it('reports quota errors instead of throwing', () => {
    const storage = { getItem: () => null, setItem: () => { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } };
    expect(saveState(seededState(), storage)).toEqual({ ok: false, error: 'Storage quota exceeded' });
  });
});
