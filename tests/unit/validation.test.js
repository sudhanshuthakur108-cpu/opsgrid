import { describe, expect, it } from 'vitest';
import { normaliseShipmentInput, validateExceptionInput, validateResolution, validateShipmentInput } from '../../src/services/validation';
import { nextSort, parseSort, serializeSort, sortRows } from '../../src/components/ui/DataTable';
import { parseDateInput, resolveRange } from '../../src/utils/dates';
import { seedDataset } from '../fixtures';

const { carriers, shipments } = seedDataset();
const valid = {
  customer: 'Acme',
  originCity: 'Boston',
  originRegion: 'MA',
  originCountry: 'US',
  destinationCity: 'Austin',
  destinationRegion: 'TX',
  destinationCountry: 'US',
  carrierId: 'CAR-01',
  priority: 'High',
  estimatedDelivery: new Date('2030-01-01T17:00:00Z'),
  weightKg: '10',
  pieces: '2',
};

describe('shipment validation', () => {
  it('accepts a complete shipment', () => {
    expect(validateShipmentInput(valid, { carriers, shipments }).valid).toBe(true);
  });

  it('flags missing and malformed fields', () => {
    const { errors } = validateShipmentInput({ ...valid, customer: '', originCountry: 'USA', pieces: '1.5', weightKg: '' }, { carriers, shipments });
    expect(Object.keys(errors)).toEqual(expect.arrayContaining(['customer', 'originCountry', 'pieces', 'weightKg']));
  });

  it('rejects identical origin and destination, suspended carriers and past ETAs for new shipments', () => {
    expect(validateShipmentInput({ ...valid, destinationCity: 'Boston', destinationRegion: 'MA' }, { carriers, shipments }).errors.destinationCity).toBeTruthy();
    expect(validateShipmentInput({ ...valid, carrierId: 'CAR-12' }, { carriers, shipments }).errors.carrierId).toMatch(/suspended/);
    expect(validateShipmentInput({ ...valid, estimatedDelivery: new Date('2020-01-01') }, { carriers, shipments, requireFutureEta: true }).errors.estimatedDelivery).toBeTruthy();
  });

  it('allows an existing shipment to keep its suspended carrier when edited', () => {
    const s = shipments.find((sh) => sh.carrierId === 'CAR-12');
    expect(validateShipmentInput({ ...valid, carrierId: 'CAR-12' }, { carriers, shipments, editingId: s.id }).errors.carrierId).toBeUndefined();
  });

  it('normalises input into the stored shape', () => {
    const n = normaliseShipmentInput({ ...valid, customer: '  Acme  ', originCountry: 'us', trackingNumber: 'og123456789' });
    expect(n).toMatchObject({ customer: 'Acme', trackingNumber: 'OG123456789', weightKg: 10, pieces: 2 });
    expect(n.origin.country).toBe('US');
  });

  it('validates exceptions and resolutions', () => {
    expect(validateExceptionInput({ category: 'Damaged Shipment', severity: 'High', description: 'short' }).errors.description).toBeTruthy();
    expect(validateResolution('done')).toBeTruthy();
    expect(validateResolution('Replacement shipped to customer')).toBeNull();
  });
});

describe('table and date helpers', () => {
  it('sorts by multiple keys', () => {
    const rows = [{ a: 1, b: 'z' }, { a: 0, b: 'y' }, { a: 1, b: 'a' }];
    const sorted = sortRows(rows, [{ key: 'a', dir: 'desc' }, { key: 'b', dir: 'asc' }], { a: (r) => r.a, b: (r) => r.b });
    expect(sorted.map((r) => r.b)).toEqual(['a', 'z', 'y']);
  });

  it('serialises sort state and cycles header clicks', () => {
    expect(serializeSort(parseSort('eta:desc,priority:asc'))).toBe('eta:desc,priority:asc');
    expect(nextSort([{ key: 'a', dir: 'asc' }], 'a', false)).toEqual([{ key: 'a', dir: 'desc' }]);
    expect(nextSort([{ key: 'a', dir: 'asc' }], 'b', true)).toEqual([{ key: 'a', dir: 'asc' }, { key: 'b', dir: 'asc' }]);
    expect(nextSort([{ key: 'a', dir: 'asc' }, { key: 'b', dir: 'desc' }], 'b', true)).toEqual([{ key: 'a', dir: 'asc' }]);
  });

  it('parses strict calendar dates and resolves ranges', () => {
    expect(parseDateInput('2026-02-30')).toBeNull();
    expect(parseDateInput('2026-02-28').getDate()).toBe(28);
    const r = resolveRange({ preset: '7d' }, new Date('2026-11-26T12:00:00Z'));
    expect(r.days).toBe(7);
    expect(resolveRange({ from: '2026-11-10', to: '2026-11-01' }).key).not.toBe('custom');
  });
});
