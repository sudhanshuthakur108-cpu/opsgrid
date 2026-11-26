import { EXCEPTION_CATEGORY as C, SEVERITIES } from '../data/constants';

const BASE = {
  [C.DELIVERY_DELAYED]: 1,
  [C.FAILED_DELIVERY]: 2,
  [C.ADDRESS_VERIFICATION]: 1,
  [C.MISSING_TRACKING]: 1,
  [C.DAMAGED]: 2,
  [C.RETURNED]: 2,
};

/**
 * Severity for automatically raised exceptions: a category baseline,
 * escalated by shipment priority (High +1, Critical +2), capped at Critical.
 */
export function severityFor(category, priority) {
  const bump = priority === 'Critical' ? 2 : priority === 'High' ? 1 : 0;
  return SEVERITIES[Math.min(3, (BASE[category] ?? 1) + bump)];
}

/** Notification level for a newly raised exception. */
export const notificationLevelFor = (severity) =>
  severity === 'Critical' ? 'critical' : severity === 'High' ? 'warning' : 'info';
