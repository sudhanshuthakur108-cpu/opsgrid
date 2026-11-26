import { ACTIVITY_TYPE as A, SYSTEM_ACTORS } from '../data/constants';
import { planLiveUpdate } from '../services/liveSimulator';
import { T } from './actionTypes';
import { appendActivity, appendNotification, commitSequences, createContext } from './helpers';
import { createAppState } from './initialState';
import { withHistory } from './history';
import { uiReducer } from './uiReducer';
import {
  applyStatusChange,
  handleAddShipmentNote,
  handleBulkStatus,
  handleBulkUpdate,
  handleCreateShipment,
  handleDeleteShipments,
  handleImportShipments,
  handleUpdateShipment,
} from './shipmentTransitions';
import {
  handleAddExceptionNote,
  handleAssignException,
  handleCreateException,
  handleReopenException,
  handleResolveException,
  handleSetExceptionStatus,
  handleUpdateException,
} from './exceptionTransitions';
import { handleReallocate, handleSetCarrierStatus } from './carrierTransitions';

/**
 * Coordinated root reducer.
 *
 * Domain slices live side by side in one state tree so that business
 * transitions spanning several domains (a status change touches shipments,
 * exceptions, activity and notifications) happen in a single, atomic reducer
 * step. Unchanged slices keep their reference, which is what lets the split
 * contexts skip re-rendering unrelated consumers.
 */
export function rootReducer(state, action) {
  const ctx = createContext(action, state);
  const p = action.payload ?? {};
  let next;

  switch (action.type) {
    case T.SHIPMENT_CREATE: next = handleCreateShipment(state, ctx, p); break;
    case T.SHIPMENT_UPDATE: next = handleUpdateShipment(state, ctx, p); break;
    case T.SHIPMENTS_DELETE: next = handleDeleteShipments(state, ctx, p); break;
    case T.SHIPMENT_STATUS_CHANGE: next = applyStatusChange(state, ctx, p); break;
    case T.SHIPMENTS_BULK_STATUS: next = handleBulkStatus(state, ctx, p); break;
    case T.SHIPMENTS_BULK_UPDATE: next = handleBulkUpdate(state, ctx, p); break;
    case T.SHIPMENT_ADD_NOTE: next = handleAddShipmentNote(state, ctx, p); break;
    case T.SHIPMENTS_IMPORT: next = handleImportShipments(state, ctx, p); break;

    case T.EXCEPTION_CREATE: next = handleCreateException(state, ctx, p); break;
    case T.EXCEPTION_ASSIGN: next = handleAssignException(state, ctx, p); break;
    case T.EXCEPTION_SET_STATUS: next = handleSetExceptionStatus(state, ctx, p); break;
    case T.EXCEPTION_UPDATE: next = handleUpdateException(state, ctx, p); break;
    case T.EXCEPTION_ADD_NOTE: next = handleAddExceptionNote(state, ctx, p); break;
    case T.EXCEPTION_RESOLVE: next = handleResolveException(state, ctx, p, applyStatusChange); break;
    case T.EXCEPTION_REOPEN: next = handleReopenException(state, ctx, p); break;

    case T.CARRIER_SET_STATUS: next = handleSetCarrierStatus(state, ctx, p); break;
    case T.CARRIER_REALLOCATE: next = handleReallocate(state, ctx, p); break;

    case T.ACTIVITY_LOG:
      next = appendActivity(state, ctx, p);
      break;

    case T.LIVE_MODE_SET: {
      if (state.ui.live.running === p.running) return state;
      next = { ...state, ui: { ...state.ui, live: { ...state.ui.live, running: p.running } } };
      next = appendActivity(next, ctx, {
        type: A.LIVE_MODE,
        entityType: 'system',
        description: p.running ? 'Started simulated live mode' : 'Stopped simulated live mode',
      });
      break;
    }

    case T.LIVE_TICK: {
      if (!state.ui.live.running) return state;
      const tick = state.ui.live.tick + 1;
      const plan = planLiveUpdate(state.shipments, tick, state.meta.seed ?? 1);
      next = { ...state, ui: { ...state.ui, live: { ...state.ui.live, tick } } };
      if (plan) {
        next = applyStatusChange(next, ctx, { ...plan, confirmed: true, actor: SYSTEM_ACTORS.SIMULATOR, simulated: true });
      }
      break;
    }

    case T.DATA_RESET: {
      const fresh = createAppState(p.dataset, { preferences: state.ui.preferences });
      next = { ...fresh, ui: { ...fresh.ui, notifications: [] } };
      next = appendActivity(next, ctx, {
        type: A.DATA_RESET,
        entityType: 'system',
        description: p.reason === 'regenerate'
          ? `Regenerated demo dataset (seed ${p.dataset.meta?.seed})`
          : 'Reset demo data to the original seed',
      });
      next = appendNotification(next, ctx, { level: 'success', title: 'Demo data ready', message: `${next.shipments.length} shipments loaded.` });
      return next;
    }

    default: {
      const ui = uiReducer(state.ui, action, ctx);
      return ui === state.ui ? state : { ...state, ui };
    }
  }

  return next === state ? state : commitSequences(next, ctx);
}

/** The reducer used by the provider: root reducer wrapped with undo/redo. */
export const appReducer = withHistory(rootReducer);
