export const T = Object.freeze({
  // Shipments
  SHIPMENT_CREATE: 'shipments/create',
  SHIPMENT_UPDATE: 'shipments/update',
  SHIPMENTS_DELETE: 'shipments/delete',
  SHIPMENT_STATUS_CHANGE: 'shipments/statusChange',
  SHIPMENTS_BULK_STATUS: 'shipments/bulkStatus',
  SHIPMENTS_BULK_UPDATE: 'shipments/bulkUpdate',
  SHIPMENT_ADD_NOTE: 'shipments/addNote',
  SHIPMENTS_IMPORT: 'shipments/import',

  // Exceptions
  EXCEPTION_CREATE: 'exceptions/create',
  EXCEPTION_ASSIGN: 'exceptions/assign',
  EXCEPTION_SET_STATUS: 'exceptions/setStatus',
  EXCEPTION_UPDATE: 'exceptions/update',
  EXCEPTION_ADD_NOTE: 'exceptions/addNote',
  EXCEPTION_RESOLVE: 'exceptions/resolve',
  EXCEPTION_REOPEN: 'exceptions/reopen',

  // Carriers
  CARRIER_SET_STATUS: 'carriers/setStatus',
  CARRIER_REALLOCATE: 'carriers/reallocate',

  // Activity
  ACTIVITY_LOG: 'activity/log',

  // UI
  PREFERENCES_UPDATE: 'ui/preferencesUpdate',
  SIDEBAR_TOGGLE: 'ui/sidebarToggle',
  COMMAND_PALETTE_SET: 'ui/commandPalette',
  SHORTCUTS_HELP_SET: 'ui/shortcutsHelp',
  NOTIFICATION_PUSH: 'ui/notificationPush',
  NOTIFICATION_MARK_READ: 'ui/notificationRead',
  NOTIFICATIONS_MARK_ALL_READ: 'ui/notificationsReadAll',
  NOTIFICATION_REMOVE: 'ui/notificationRemove',
  NOTIFICATIONS_CLEAR: 'ui/notificationsClear',

  // Simulation
  LIVE_MODE_SET: 'live/set',
  LIVE_TICK: 'live/tick',

  // Data lifecycle
  DATA_RESET: 'data/reset',

  // History
  HISTORY_UNDO: 'history/undo',
  HISTORY_REDO: 'history/redo',
});

/** Actions whose domain effects (shipments + exceptions) can be undone. */
export const UNDOABLE_ACTIONS = new Set([
  T.SHIPMENT_CREATE,
  T.SHIPMENT_UPDATE,
  T.SHIPMENTS_DELETE,
  T.SHIPMENT_STATUS_CHANGE,
  T.SHIPMENTS_BULK_STATUS,
  T.SHIPMENTS_BULK_UPDATE,
  T.SHIPMENT_ADD_NOTE,
  T.SHIPMENTS_IMPORT,
  T.EXCEPTION_CREATE,
  T.EXCEPTION_ASSIGN,
  T.EXCEPTION_SET_STATUS,
  T.EXCEPTION_UPDATE,
  T.EXCEPTION_ADD_NOTE,
  T.EXCEPTION_RESOLVE,
  T.EXCEPTION_REOPEN,
  T.CARRIER_REALLOCATE,
]);

/** Actions that replace the dataset wholesale and invalidate history. */
export const HISTORY_RESET_ACTIONS = new Set([T.DATA_RESET]);
