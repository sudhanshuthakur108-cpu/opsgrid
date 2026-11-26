/**
 * Domain vocabulary shared by reducers, generators, validation and UI.
 * Keep values stable: they are persisted to localStorage and appear in CSV files.
 */

export const SHIPMENT_STATUS = Object.freeze({
  CREATED: 'Created',
  PICKED_UP: 'Picked Up',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  DELAYED: 'Delayed',
  FAILED_DELIVERY: 'Failed Delivery',
  ADDRESS_ISSUE: 'Address Issue',
  RETURNED: 'Returned',
});

/** Ordered happy-path lifecycle. */
export const LIFECYCLE = [
  SHIPMENT_STATUS.CREATED,
  SHIPMENT_STATUS.PICKED_UP,
  SHIPMENT_STATUS.IN_TRANSIT,
  SHIPMENT_STATUS.OUT_FOR_DELIVERY,
  SHIPMENT_STATUS.DELIVERED,
];

export const EXCEPTIONAL_STATUSES = [
  SHIPMENT_STATUS.DELAYED,
  SHIPMENT_STATUS.FAILED_DELIVERY,
  SHIPMENT_STATUS.ADDRESS_ISSUE,
  SHIPMENT_STATUS.RETURNED,
];

export const ALL_STATUSES = [...LIFECYCLE, ...EXCEPTIONAL_STATUSES];

/** Statuses where the shipment is physically moving through the network. */
export const IN_TRANSIT_STATUSES = [
  SHIPMENT_STATUS.PICKED_UP,
  SHIPMENT_STATUS.IN_TRANSIT,
  SHIPMENT_STATUS.OUT_FOR_DELIVERY,
];

/** Statuses that will not change again without an override. */
export const TERMINAL_STATUSES = [SHIPMENT_STATUS.DELIVERED, SHIPMENT_STATUS.RETURNED];

/** "Active" = not in a terminal status. */
export const isActiveStatus = (status) => !TERMINAL_STATUSES.includes(status);

export const PRIORITIES = ['Low', 'Standard', 'High', 'Critical'];
export const PRIORITY_RANK = { Low: 0, Standard: 1, High: 2, Critical: 3 };

export const EXCEPTION_CATEGORY = Object.freeze({
  DELIVERY_DELAYED: 'Delivery Delayed',
  FAILED_DELIVERY: 'Failed Delivery',
  ADDRESS_VERIFICATION: 'Address Verification',
  MISSING_TRACKING: 'Missing Tracking Update',
  DAMAGED: 'Damaged Shipment',
  RETURNED: 'Returned Shipment',
});
export const EXCEPTION_CATEGORIES = Object.values(EXCEPTION_CATEGORY);

export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
export const SEVERITY_RANK = { Low: 0, Medium: 1, High: 2, Critical: 3 };

export const EXCEPTION_STATUS = Object.freeze({
  OPEN: 'Open',
  INVESTIGATING: 'Investigating',
  RESOLVED: 'Resolved',
});
export const EXCEPTION_STATUSES = Object.values(EXCEPTION_STATUS);

/** Shipment statuses that automatically raise an exception of a given category. */
export const STATUS_EXCEPTION_MAP = {
  [SHIPMENT_STATUS.DELAYED]: EXCEPTION_CATEGORY.DELIVERY_DELAYED,
  [SHIPMENT_STATUS.FAILED_DELIVERY]: EXCEPTION_CATEGORY.FAILED_DELIVERY,
  [SHIPMENT_STATUS.ADDRESS_ISSUE]: EXCEPTION_CATEGORY.ADDRESS_VERIFICATION,
  [SHIPMENT_STATUS.RETURNED]: EXCEPTION_CATEGORY.RETURNED,
};

/** Exception categories that are auto-resolved when the shipment is delivered. */
export const AUTO_RESOLVE_ON_DELIVERY = [
  EXCEPTION_CATEGORY.DELIVERY_DELAYED,
  EXCEPTION_CATEGORY.FAILED_DELIVERY,
  EXCEPTION_CATEGORY.ADDRESS_VERIFICATION,
  EXCEPTION_CATEGORY.MISSING_TRACKING,
];

export const CARRIER_STATUSES = ['Active', 'Probation', 'Suspended'];
export const CARRIER_MODES = ['Ground', 'Express', 'Air', 'Rail', 'Ocean'];

/** Operations owners exceptions can be assigned to. */
export const OPS_OWNERS = [
  { id: 'OWN-01', name: 'Maya Chen', team: 'Network Ops' },
  { id: 'OWN-02', name: 'Daniel Okafor', team: 'Carrier Relations' },
  { id: 'OWN-03', name: 'Priya Raman', team: 'Customer Escalations' },
  { id: 'OWN-04', name: 'Lucas Ferreira', team: 'Network Ops' },
  { id: 'OWN-05', name: 'Sofia Novak', team: 'Claims & Damages' },
  { id: 'OWN-06', name: 'Ethan Brooks', team: 'Last Mile' },
];
export const ownerName = (ownerId) => OPS_OWNERS.find((o) => o.id === ownerId)?.name ?? 'Unassigned';

export const ACTIVITY_TYPE = Object.freeze({
  SHIPMENT_CREATED: 'shipment.created',
  SHIPMENT_UPDATED: 'shipment.updated',
  SHIPMENT_DELETED: 'shipment.deleted',
  STATUS_CHANGED: 'shipment.status_changed',
  CARRIER_CHANGED: 'shipment.carrier_changed',
  TRACKING_NOTE: 'shipment.tracking_note',
  EXCEPTION_CREATED: 'exception.created',
  EXCEPTION_ASSIGNED: 'exception.assigned',
  EXCEPTION_UPDATED: 'exception.updated',
  EXCEPTION_RESOLVED: 'exception.resolved',
  EXCEPTION_REOPENED: 'exception.reopened',
  CARRIER_STATUS_CHANGED: 'carrier.status_changed',
  SHIPMENTS_REALLOCATED: 'carrier.reallocated',
  DATA_IMPORTED: 'data.imported',
  DATA_EXPORTED: 'data.exported',
  DATA_RESET: 'data.reset',
  HISTORY_UNDO: 'history.undo',
  HISTORY_REDO: 'history.redo',
  LIVE_MODE: 'system.live_mode',
  SETTINGS_UPDATED: 'system.settings_updated',
});

export const ACTIVITY_LABELS = {
  [ACTIVITY_TYPE.SHIPMENT_CREATED]: 'Shipment created',
  [ACTIVITY_TYPE.SHIPMENT_UPDATED]: 'Shipment updated',
  [ACTIVITY_TYPE.SHIPMENT_DELETED]: 'Shipment deleted',
  [ACTIVITY_TYPE.STATUS_CHANGED]: 'Status changed',
  [ACTIVITY_TYPE.CARRIER_CHANGED]: 'Carrier changed',
  [ACTIVITY_TYPE.TRACKING_NOTE]: 'Tracking note',
  [ACTIVITY_TYPE.EXCEPTION_CREATED]: 'Exception raised',
  [ACTIVITY_TYPE.EXCEPTION_ASSIGNED]: 'Exception assigned',
  [ACTIVITY_TYPE.EXCEPTION_UPDATED]: 'Exception updated',
  [ACTIVITY_TYPE.EXCEPTION_RESOLVED]: 'Exception resolved',
  [ACTIVITY_TYPE.EXCEPTION_REOPENED]: 'Exception reopened',
  [ACTIVITY_TYPE.CARRIER_STATUS_CHANGED]: 'Carrier status changed',
  [ACTIVITY_TYPE.SHIPMENTS_REALLOCATED]: 'Shipments reallocated',
  [ACTIVITY_TYPE.DATA_IMPORTED]: 'Data imported',
  [ACTIVITY_TYPE.DATA_EXPORTED]: 'Data exported',
  [ACTIVITY_TYPE.DATA_RESET]: 'Data reset',
  [ACTIVITY_TYPE.HISTORY_UNDO]: 'Undo',
  [ACTIVITY_TYPE.HISTORY_REDO]: 'Redo',
  [ACTIVITY_TYPE.LIVE_MODE]: 'Live mode',
  [ACTIVITY_TYPE.SETTINGS_UPDATED]: 'Settings updated',
};

export const SYSTEM_ACTORS = {
  SIMULATOR: 'Live Simulator',
  IMPORTER: 'CSV Importer',
  SYSTEM: 'OPSGRID System',
};

export const SHIPMENT_COLUMNS = [
  { key: 'trackingNumber', label: 'Tracking ID', required: true },
  { key: 'customer', label: 'Customer' },
  { key: 'origin', label: 'Origin' },
  { key: 'destination', label: 'Destination' },
  { key: 'carrier', label: 'Carrier' },
  { key: 'status', label: 'Status' },
  { key: 'priority', label: 'Priority' },
  { key: 'estimatedDelivery', label: 'Est. delivery' },
  { key: 'createdAt', label: 'Created' },
  { key: 'weightKg', label: 'Weight' },
];
export const DEFAULT_VISIBLE_COLUMNS = [
  'trackingNumber', 'customer', 'origin', 'destination', 'carrier', 'status', 'priority', 'estimatedDelivery',
];

export const DATE_PRESETS = [
  { key: '7d', label: '7D', days: 7, description: 'Last 7 days' },
  { key: '14d', label: '14D', days: 14, description: 'Last 14 days' },
  { key: '30d', label: '30D', days: 30, description: 'Last 30 days' },
  { key: '90d', label: '90D', days: 90, description: 'Last 90 days' },
  { key: 'all', label: 'All', days: null, description: 'All time' },
];

export const DASHBOARD_WIDGETS = [
  { key: 'volume', label: 'Shipment volume' },
  { key: 'performance', label: 'Delivery performance' },
  { key: 'status', label: 'Status distribution' },
  { key: 'carriers', label: 'Carrier performance' },
  { key: 'activity', label: 'Recent activity' },
  { key: 'exceptions', label: 'Critical exceptions' },
];
