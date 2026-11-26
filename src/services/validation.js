import { ALL_STATUSES, PRIORITIES, EXCEPTION_CATEGORIES, SEVERITIES } from '../data/constants';
import { toDate } from '../utils/dates';

const TRACKING_RE = /^[A-Z0-9]{8,20}$/;
const text = (v) => (typeof v === 'string' ? v.trim() : '');

/**
 * Validate shipment form / import input.
 * `input` shape mirrors the shipment form:
 *   { trackingNumber?, customer, originCity, originRegion, originCountry,
 *     destinationCity, destinationRegion, destinationCountry, carrierId,
 *     priority, estimatedDelivery (Date|ISO), weightKg, pieces, status? }
 * Returns { valid, errors: { field: message } }.
 */
export function validateShipmentInput(input, { carriers = [], shipments = [], editingId = null, now = new Date(), requireFutureEta = false } = {}) {
  const errors = {};

  const tracking = text(input.trackingNumber).toUpperCase();
  if (tracking) {
    if (!TRACKING_RE.test(tracking)) errors.trackingNumber = 'Use 8–20 uppercase letters or digits.';
    else if (shipments.some((s) => s.trackingNumber === tracking && s.id !== editingId)) {
      errors.trackingNumber = 'Tracking number already exists.';
    }
  }

  const customer = text(input.customer);
  if (!customer) errors.customer = 'Customer is required.';
  else if (customer.length < 2) errors.customer = 'Customer name is too short.';
  else if (customer.length > 80) errors.customer = 'Keep customer names under 80 characters.';

  for (const side of ['origin', 'destination']) {
    if (!text(input[`${side}City`])) errors[`${side}City`] = 'City is required.';
    if (!text(input[`${side}Region`])) errors[`${side}Region`] = 'Region is required.';
    const country = text(input[`${side}Country`]);
    if (!/^[A-Za-z]{2}$/.test(country)) errors[`${side}Country`] = 'Use a 2-letter country code.';
  }
  if (
    !errors.destinationCity &&
    text(input.originCity).toLowerCase() === text(input.destinationCity).toLowerCase() &&
    text(input.originRegion).toLowerCase() === text(input.destinationRegion).toLowerCase() &&
    text(input.originCity)
  ) {
    errors.destinationCity = 'Destination must differ from origin.';
  }

  const carrier = carriers.find((c) => c.id === input.carrierId);
  if (!input.carrierId) errors.carrierId = 'Select a carrier.';
  else if (!carrier) errors.carrierId = 'Unknown carrier.';
  else if (carrier.status === 'Suspended') {
    const existing = editingId ? shipments.find((s) => s.id === editingId) : null;
    if (!existing || existing.carrierId !== carrier.id) errors.carrierId = `${carrier.name} is suspended and cannot take new shipments.`;
  }

  if (!PRIORITIES.includes(input.priority)) errors.priority = 'Select a priority.';
  if (input.status !== undefined && input.status !== '' && !ALL_STATUSES.includes(input.status)) errors.status = 'Unknown status.';

  const eta = input.estimatedDelivery instanceof Date ? input.estimatedDelivery : toDate(input.estimatedDelivery);
  if (!eta) errors.estimatedDelivery = 'Enter a valid estimated delivery date.';
  else if (requireFutureEta && eta.getTime() < now.getTime() - 86400000) errors.estimatedDelivery = 'Estimated delivery cannot be in the past.';

  const weight = Number(input.weightKg);
  if (input.weightKg === '' || input.weightKg === undefined || Number.isNaN(weight)) errors.weightKg = 'Weight is required.';
  else if (weight <= 0 || weight > 30000) errors.weightKg = 'Weight must be between 0 and 30,000 kg.';

  const pieces = Number(input.pieces);
  if (!Number.isInteger(pieces) || pieces < 1 || pieces > 999) errors.pieces = 'Pieces must be a whole number from 1 to 999.';

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateExceptionInput(input) {
  const errors = {};
  if (!EXCEPTION_CATEGORIES.includes(input.category)) errors.category = 'Select a category.';
  if (!SEVERITIES.includes(input.severity)) errors.severity = 'Select a severity.';
  const d = text(input.description);
  if (d.length < 10) errors.description = 'Describe the exception (at least 10 characters).';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateResolution(notes) {
  const n = text(notes);
  if (n.length < 10) return 'Resolution notes must be at least 10 characters.';
  return null;
}

/** Normalise validated form input into shipment fields. */
export function normaliseShipmentInput(input) {
  const eta = input.estimatedDelivery instanceof Date ? input.estimatedDelivery : toDate(input.estimatedDelivery);
  return {
    trackingNumber: text(input.trackingNumber).toUpperCase() || undefined,
    customer: text(input.customer),
    origin: { city: text(input.originCity), region: text(input.originRegion), country: text(input.originCountry).toUpperCase() },
    destination: {
      city: text(input.destinationCity),
      region: text(input.destinationRegion),
      country: text(input.destinationCountry).toUpperCase(),
    },
    carrierId: input.carrierId,
    priority: input.priority,
    estimatedDelivery: eta.toISOString(),
    weightKg: Math.round(Number(input.weightKg) * 10) / 10,
    pieces: Number(input.pieces),
    notes: text(input.notes),
  };
}
