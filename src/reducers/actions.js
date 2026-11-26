import { T } from './actionTypes';
import { createNonce, createTrackingNumber } from '../utils/ids';

/**
 * Action creators.
 *
 * Every action carries `meta.nonce` and `meta.timestamp`, generated here —
 * outside the reducer — so reducers stay pure and replayable. Undoable
 * actions also carry a human-readable `meta.label` for the history stack.
 */
const make = (type, payload = {}, label) => ({
  type,
  payload,
  meta: { nonce: createNonce(), timestamp: new Date().toISOString(), ...(label ? { label } : {}) },
});

/* Shipments --------------------------------------------------------- */

export const createShipment = (fields) =>
  make(T.SHIPMENT_CREATE, { fields: { ...fields, trackingNumber: fields.trackingNumber || createTrackingNumber() } }, 'Create shipment');

export const updateShipment = (id, changes) => make(T.SHIPMENT_UPDATE, { id, changes }, 'Edit shipment');

export const deleteShipments = (ids) =>
  make(T.SHIPMENTS_DELETE, { ids }, ids.length === 1 ? 'Delete shipment' : `Delete ${ids.length} shipments`);

export const changeShipmentStatus = ({ id, to, note = '', location = '', confirmed = false }) =>
  make(T.SHIPMENT_STATUS_CHANGE, { id, to, note, location, confirmed }, `Status → ${to}`);

export const bulkChangeStatus = ({ ids, to, confirmed = false, note = '' }) =>
  make(T.SHIPMENTS_BULK_STATUS, { ids, to, confirmed, note }, `Bulk status → ${to}`);

export const bulkUpdateShipments = ({ ids, changes }) =>
  make(T.SHIPMENTS_BULK_UPDATE, { ids, changes }, `Bulk update ${ids.length} shipments`);

export const addShipmentNote = (id, note) => make(T.SHIPMENT_ADD_NOTE, { id, note }, 'Add tracking note');

export const importShipments = (rows, fileName) =>
  make(
    T.SHIPMENTS_IMPORT,
    { rows: rows.map((r) => ({ ...r, trackingNumber: r.trackingNumber || createTrackingNumber() })), fileName },
    `Import ${rows.length} shipments`,
  );

/* Exceptions -------------------------------------------------------- */

export const createException = ({ shipmentId, category, severity, description, ownerId = null }) =>
  make(T.EXCEPTION_CREATE, { shipmentId, category, severity, description, ownerId }, 'Raise exception');

export const assignException = (id, ownerId) => make(T.EXCEPTION_ASSIGN, { id, ownerId }, 'Assign exception');

export const setExceptionStatus = (id, status) => make(T.EXCEPTION_SET_STATUS, { id, status }, `Exception → ${status}`);

export const updateException = (id, changes) => make(T.EXCEPTION_UPDATE, { id, changes }, 'Update exception');

export const addExceptionNote = (id, note) => make(T.EXCEPTION_ADD_NOTE, { id, note }, 'Add exception note');

export const resolveException = ({ id, notes, followUpStatus = null, confirmed = false }) =>
  make(T.EXCEPTION_RESOLVE, { id, notes, followUpStatus, confirmed }, 'Resolve exception');

export const reopenException = (id, reason) => make(T.EXCEPTION_REOPEN, { id, reason }, 'Reopen exception');

/* Carriers ---------------------------------------------------------- */

export const setCarrierStatus = (id, status, reason = '') => make(T.CARRIER_SET_STATUS, { id, status, reason });

export const reallocateShipments = ({ fromId, toId, shipmentIds }) =>
  make(T.CARRIER_REALLOCATE, { fromId, toId, shipmentIds }, `Reallocate ${shipmentIds.length} shipments`);

/* Activity / UI ----------------------------------------------------- */

export const logActivity = (entry) => make(T.ACTIVITY_LOG, entry);
export const updatePreferences = (patch) => make(T.PREFERENCES_UPDATE, { patch });
export const toggleSidebar = () => make(T.SIDEBAR_TOGGLE);
export const setCommandPalette = (open) => make(T.COMMAND_PALETTE_SET, { open });
export const setShortcutsHelp = (open) => make(T.SHORTCUTS_HELP_SET, { open });
export const pushNotification = ({ level = 'info', title, message = '', link = null }) =>
  make(T.NOTIFICATION_PUSH, { level, title, message, link });
export const markNotificationRead = (id) => make(T.NOTIFICATION_MARK_READ, { id });
export const markAllNotificationsRead = () => make(T.NOTIFICATIONS_MARK_ALL_READ);
export const removeNotification = (id) => make(T.NOTIFICATION_REMOVE, { id });
export const clearNotifications = () => make(T.NOTIFICATIONS_CLEAR);

export const setLiveMode = (running) => make(T.LIVE_MODE_SET, { running });
export const liveTick = () => make(T.LIVE_TICK);

export const resetData = (dataset, reason = 'reset') => make(T.DATA_RESET, { dataset, reason });

export const undo = () => make(T.HISTORY_UNDO);
export const redo = () => make(T.HISTORY_REDO);
