import { ACTIVITY_TYPE as A } from '../data/constants';
import { HISTORY_RESET_ACTIONS, T, UNDOABLE_ACTIONS } from './actionTypes';
import { appendActivity, appendNotification, createContext } from './helpers';
import { emptyHistory } from './initialState';

export const HISTORY_LIMIT = 40;
const COLLECTIONS = ['shipments', 'exceptions'];

/**
 * Undo / redo
 * -----------
 * History stores *entity patches* rather than whole-state snapshots:
 * for each undoable action we record { collection, id, before, after, index }
 * for every shipment / exception whose reference changed. Because state is
 * immutable, `before`/`after` are shared references, so a history entry costs
 * almost nothing.
 *
 * Undo only applies when every patched entity is still exactly `after`
 * (reference equality). If something else — live mode, a later edit — has
 * touched that record since, undo is refused instead of silently clobbering
 * newer data. UI state, preferences and notifications are never in history.
 * The activity log is append-only: undo/redo add audit entries rather than
 * erasing the original ones.
 */
export function diffCollections(prev, next) {
  const patches = [];
  for (const key of COLLECTIONS) {
    if (prev[key] === next[key]) continue;
    const prevIndex = new Map(prev[key].map((e, i) => [e.id, i]));
    const nextIds = new Set();
    next[key].forEach((entity, index) => {
      nextIds.add(entity.id);
      const pi = prevIndex.get(entity.id);
      const before = pi === undefined ? null : prev[key][pi];
      if (before !== entity) patches.push({ collection: key, id: entity.id, before, after: entity, index });
    });
    prev[key].forEach((entity, index) => {
      if (!nextIds.has(entity.id)) patches.push({ collection: key, id: entity.id, before: entity, after: null, index });
    });
  }
  return patches;
}

/** Apply patches in direction 'undo' (after -> before) or 'redo' (before -> after). */
function applyPatches(state, patches, direction) {
  const from = direction === 'undo' ? 'after' : 'before';
  const to = direction === 'undo' ? 'before' : 'after';

  // Conflict check first — all or nothing.
  for (const p of patches) {
    const current = state[p.collection].find((e) => e.id === p.id) ?? null;
    if (current !== p[from]) return null;
  }

  const next = { ...state };
  for (const key of COLLECTIONS) {
    const relevant = patches.filter((p) => p.collection === key);
    if (!relevant.length) continue;
    let list = [...state[key]];
    // Removals / replacements
    const byId = new Map(relevant.map((p) => [p.id, p]));
    list = list.flatMap((e) => {
      const p = byId.get(e.id);
      if (!p) return [e];
      return p[to] ? [p[to]] : [];
    });
    // Re-insertions at their original index (ascending to keep positions stable)
    const inserts = relevant.filter((p) => p[from] === null && p[to] !== null).sort((a, b) => a.index - b.index);
    for (const p of inserts) list.splice(Math.min(p.index, list.length), 0, p[to]);
    next[key] = list;
  }
  return next;
}

function step(state, action, direction) {
  const source = direction === 'undo' ? 'past' : 'future';
  const target = direction === 'undo' ? 'future' : 'past';
  const stack = state.history[source];
  if (!stack.length) return state;
  const entry = stack[stack.length - 1];
  const ctx = createContext(action, state);
  const applied = applyPatches(state, entry.patches, direction);

  if (!applied) {
    // Stale entry: drop it and tell the user why nothing happened.
    let next = { ...state, history: { ...state.history, [source]: stack.slice(0, -1) } };
    next = appendNotification(next, ctx, {
      level: 'warning',
      title: `Cannot ${direction} "${entry.label}"`,
      message: 'The affected records changed after this action, so it was removed from history.',
    });
    return next;
  }

  let next = {
    ...applied,
    history: {
      ...state.history,
      [source]: stack.slice(0, -1),
      [target]: [...state.history[target], entry].slice(-HISTORY_LIMIT),
    },
  };
  next = appendActivity(next, ctx, {
    type: direction === 'undo' ? A.HISTORY_UNDO : A.HISTORY_REDO,
    entityType: 'system',
    description: `${direction === 'undo' ? 'Undid' : 'Redid'}: ${entry.label}`,
  });
  return next;
}

export function withHistory(reducer) {
  return function historyReducer(state, action) {
    if (action.type === T.HISTORY_UNDO) return step(state, action, 'undo');
    if (action.type === T.HISTORY_REDO) return step(state, action, 'redo');

    const next = reducer(state, action);
    if (next === state) return state;

    if (HISTORY_RESET_ACTIONS.has(action.type)) return { ...next, history: emptyHistory() };

    if (UNDOABLE_ACTIONS.has(action.type)) {
      const patches = diffCollections(state, next);
      if (!patches.length) return next;
      const entry = { id: action.meta?.nonce ?? String(Date.now()), label: action.meta?.label ?? action.type, timestamp: action.meta?.timestamp, patches };
      return { ...next, history: { past: [...state.history.past, entry].slice(-HISTORY_LIMIT), future: [] } };
    }
    return next;
  };
}
