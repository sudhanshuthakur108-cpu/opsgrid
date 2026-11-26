import { useContext } from 'react';
import {
  ActivityStateContext,
  CarrierStateContext,
  DispatchContext,
  ExceptionStateContext,
  HistoryStateContext,
  ShipmentStateContext,
  UIStateContext,
} from '../contexts';

function useRequiredContext(context, name) {
  const value = useContext(context);
  if (value === null) throw new Error(`${name} must be used inside <OpsProvider>`);
  return value;
}

/** { shipments, byId } */
export const useShipments = () => useRequiredContext(ShipmentStateContext, 'useShipments');

export const useShipment = (id) => useShipments().byId.get(id) ?? null;

/** { exceptions, byId, byShipment, openCount } */
export const useExceptions = () => useRequiredContext(ExceptionStateContext, 'useExceptions');

/** { carriers, byId } */
export const useCarriers = () => useRequiredContext(CarrierStateContext, 'useCarriers');

/** Activity entries, newest first. */
export const useActivity = () => useRequiredContext(ActivityStateContext, 'useActivity');

/** UI slice: preferences, notifications, command palette, live mode, meta. */
export const useUI = () => useRequiredContext(UIStateContext, 'useUI');

export const usePreferences = () => useUI().preferences;

/** { canUndo, canRedo, undoLabel, redoLabel, depth } */
export const useHistoryState = () => useRequiredContext(HistoryStateContext, 'useHistoryState');

/** Stable dispatch function — never changes identity. */
export const useOpsDispatch = () => useRequiredContext(DispatchContext, 'useOpsDispatch');
