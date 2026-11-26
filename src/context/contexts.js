import { createContext } from 'react';

/**
 * One context per state domain, plus a dispatch-only context.
 * Consumers subscribe only to the slice they read; dispatch-only consumers
 * never re-render on state changes because `dispatch` is referentially stable.
 */
export const ShipmentStateContext = createContext(null);
export const ExceptionStateContext = createContext(null);
export const CarrierStateContext = createContext(null);
export const ActivityStateContext = createContext(null);
export const UIStateContext = createContext(null);
export const HistoryStateContext = createContext(null);
export const DispatchContext = createContext(null);

ShipmentStateContext.displayName = 'ShipmentStateContext';
ExceptionStateContext.displayName = 'ExceptionStateContext';
CarrierStateContext.displayName = 'CarrierStateContext';
ActivityStateContext.displayName = 'ActivityStateContext';
UIStateContext.displayName = 'UIStateContext';
HistoryStateContext.displayName = 'HistoryStateContext';
DispatchContext.displayName = 'DispatchContext';
