import { useEffect, useMemo, useReducer, useRef } from 'react';
import {
  ActivityStateContext,
  CarrierStateContext,
  DispatchContext,
  ExceptionStateContext,
  HistoryStateContext,
  ShipmentStateContext,
  UIStateContext,
} from './contexts';
import { appReducer } from '../reducers/rootReducer';
import { createAppState } from '../reducers/initialState';
import { generateSeedData } from '../data/generators/generateSeedData';
import { loadState, saveState } from '../services/storage';
import { EXCEPTION_STATUS } from '../data/constants';

const PERSIST_DEBOUNCE_MS = 300;

/** Load persisted state, falling back to deterministic seed data. */
export function initializeState(storage) {
  const result = loadState(storage);
  if (result.status === 'loaded' || result.status === 'migrated') return result.state;

  const state = createAppState(generateSeedData());
  if (result.status === 'invalid') {
    // Surface the recovery to the user instead of failing silently.
    const notice = {
      id: 'NTF-storage-recovery',
      level: 'warning',
      title: 'Stored data could not be loaded',
      message: `${result.error}. A fresh demo dataset was loaded instead.`,
      link: null,
      timestamp: new Date().toISOString(),
      read: false,
    };
    return { ...state, ui: { ...state.ui, notifications: [notice] } };
  }
  return state;
}

const indexById = (list) => new Map(list.map((item) => [item.id, item]));

export function OpsProvider({ children, initialState, storage, persist = true }) {
  const [state, dispatch] = useReducer(appReducer, undefined, () => initialState ?? initializeState(storage));

  // Persist domain data + preferences (debounced). Transient UI and history are excluded.
  const latest = useRef(state);
  latest.current = state;
  useEffect(() => {
    if (!persist) return undefined;
    const t = setTimeout(() => saveState(latest.current, storage), PERSIST_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [persist, storage, state.shipments, state.exceptions, state.carriers, state.activity, state.ui.preferences, state.ui.notifications, state.meta]);

  // Flush pending writes when the tab is hidden or closed.
  useEffect(() => {
    if (!persist) return undefined;
    const flush = () => saveState(latest.current, storage);
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [persist, storage]);

  const shipmentValue = useMemo(
    () => ({ shipments: state.shipments, byId: indexById(state.shipments) }),
    [state.shipments],
  );

  const exceptionValue = useMemo(() => {
    const byShipment = new Map();
    for (const x of state.exceptions) {
      if (!byShipment.has(x.shipmentId)) byShipment.set(x.shipmentId, []);
      byShipment.get(x.shipmentId).push(x);
    }
    const openCount = state.exceptions.filter((x) => x.status !== EXCEPTION_STATUS.RESOLVED).length;
    return { exceptions: state.exceptions, byId: indexById(state.exceptions), byShipment, openCount };
  }, [state.exceptions]);

  const carrierValue = useMemo(
    () => ({ carriers: state.carriers, byId: indexById(state.carriers) }),
    [state.carriers],
  );

  const uiValue = useMemo(() => ({ ...state.ui, meta: state.meta }), [state.ui, state.meta]);

  const historyValue = useMemo(() => {
    const { past, future } = state.history;
    return {
      canUndo: past.length > 0,
      canRedo: future.length > 0,
      undoLabel: past[past.length - 1]?.label ?? null,
      redoLabel: future[future.length - 1]?.label ?? null,
      depth: past.length,
    };
  }, [state.history]);

  return (
    <DispatchContext.Provider value={dispatch}>
      <UIStateContext.Provider value={uiValue}>
        <HistoryStateContext.Provider value={historyValue}>
          <CarrierStateContext.Provider value={carrierValue}>
            <ShipmentStateContext.Provider value={shipmentValue}>
              <ExceptionStateContext.Provider value={exceptionValue}>
                <ActivityStateContext.Provider value={state.activity}>{children}</ActivityStateContext.Provider>
              </ExceptionStateContext.Provider>
            </ShipmentStateContext.Provider>
          </CarrierStateContext.Provider>
        </HistoryStateContext.Provider>
      </UIStateContext.Provider>
    </DispatchContext.Provider>
  );
}
