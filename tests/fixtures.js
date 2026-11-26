import { generateSeedData } from '../src/data/generators/generateSeedData';
import { createAppState } from '../src/reducers/initialState';

export const ANCHOR = new Date('2026-11-26T12:00:00Z');

let cached;
/** Deterministic seeded dataset shared across tests (generated once). */
export const seedDataset = () => {
  cached = cached ?? generateSeedData({ anchor: ANCHOR });
  return cached;
};

export const seededState = () => createAppState(seedDataset());

const carrier = (id, extra = {}) => ({ id, name: `Carrier ${id}`, code: id.replace('CAR-', 'C'), mode: 'Ground', status: 'Active', hq: 'X', slaDays: 3, ...extra });

const event = (status, timestamp) => ({ id: `E-${status}-${timestamp}`, type: 'status', status, location: '', description: status, timestamp, actor: 'test' });

export function makeShipment(id, overrides = {}) {
  const createdAt = overrides.createdAt ?? '2026-11-20T10:00:00.000Z';
  return {
    id,
    trackingNumber: `OG${id.replace(/\D/g, '').padStart(10, '0')}`,
    reference: '',
    customer: 'Test Co',
    origin: { city: 'Chicago', region: 'IL', country: 'US' },
    destination: { city: 'Denver', region: 'CO', country: 'US' },
    carrierId: 'CAR-01',
    status: 'Created',
    priority: 'Standard',
    weightKg: 10,
    pieces: 1,
    createdAt,
    updatedAt: createdAt,
    estimatedDelivery: '2026-11-24T17:00:00.000Z',
    deliveredAt: null,
    notes: '',
    events: [event('Created', createdAt)],
    ...overrides,
  };
}

/** Small hand-built state for precise reducer assertions. */
export function smallState(shipments = [makeShipment('SHP-000001')], exceptions = []) {
  return createAppState({
    shipments,
    exceptions,
    carriers: [carrier('CAR-01'), carrier('CAR-02'), carrier('CAR-03', { status: 'Suspended' })],
    activity: [],
    meta: { seed: 1 },
  });
}

/** Wrap a creator-produced action with a fixed nonce/timestamp for determinism. */
export const fixed = (action, timestamp = '2026-11-26T12:00:00.000Z', nonce = 'T1') => ({
  ...action,
  meta: { ...action.meta, timestamp, nonce },
});
