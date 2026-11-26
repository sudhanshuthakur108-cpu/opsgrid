import { describe, expect, it } from 'vitest';
import { IMPORT_COLUMNS, parseCSV, parseShipmentImport, shipmentsToCSV, toCSV } from '../../src/services/csv';
import { seedDataset } from '../fixtures';

const header = IMPORT_COLUMNS.map((c) => c.key).join(',');
const row = (over = {}) => {
  const base = {
    tracking_number: '',
    customer: 'Acme Retail',
    origin_city: 'Chicago',
    origin_region: 'IL',
    origin_country: 'US',
    destination_city: 'Denver',
    destination_region: 'CO',
    destination_country: 'US',
    carrier: 'NWF',
    priority: 'Standard',
    estimated_delivery: '2030-01-15',
    weight_kg: '12.5',
    pieces: '2',
    status: '',
    reference: 'PO-1',
    ...over,
  };
  return IMPORT_COLUMNS.map((c) => base[c.key]).join(',');
};

describe('CSV parsing', () => {
  it('handles quotes, escaped quotes, embedded commas/newlines and CRLF', () => {
    const rows = parseCSV('a,b,c\r\n"x, y","he said ""hi""","multi\nline"\r\n');
    expect(rows).toEqual([
      ['a', 'b', 'c'],
      ['x, y', 'he said "hi"', 'multi\nline'],
    ]);
  });

  it('escapes on export and neutralises formula injection', () => {
    expect(toCSV(['h'], [['a,b'], ['=SUM(A1)'], ['q"t']])).toBe('h\r\n"a,b"\r\n\'=SUM(A1)\r\n"q""t"');
  });

  it('exported shipments re-parse with one row per shipment', () => {
    const { shipments, carriers } = seedDataset();
    const parsed = parseCSV(shipmentsToCSV(shipments.slice(0, 20), carriers));
    expect(parsed).toHaveLength(21);
    expect(parsed[1][1]).toBe(shipments[0].trackingNumber);
  });
});

describe('shipment import validation', () => {
  const { carriers, shipments } = seedDataset();

  it('accepts valid rows and resolves carriers by code', () => {
    const result = parseShipmentImport(`${header}\n${row()}`, { carriers, shipments });
    expect(result.ok).toBe(true);
    expect(result.validCount).toBe(1);
    expect(result.rows[0].record).toMatchObject({ customer: 'Acme Retail', carrierId: 'CAR-01', status: 'Created' });
  });

  it('flags each invalid row with field-level reasons', () => {
    const csv = [
      header,
      row({ customer: '' }),
      row({ carrier: 'NOPE' }),
      row({ priority: 'Urgent', weight_kg: '-1' }),
      row({ estimated_delivery: '2030-02-31' }),
      row({ carrier: 'GRT' }), // suspended carrier
      row({ tracking_number: shipments[0].trackingNumber }), // duplicate of existing
      row({ tracking_number: 'OG1111111111' }),
      row({ tracking_number: 'OG1111111111' }), // duplicate within file
    ].join('\n');
    const result = parseShipmentImport(csv, { carriers, shipments });
    const errs = result.rows.map((r) => Object.keys(r.errors));
    expect(errs[0]).toContain('customer');
    expect(errs[1]).toContain('carrierId');
    expect(errs[2]).toEqual(expect.arrayContaining(['priority', 'weightKg']));
    expect(errs[3]).toContain('estimatedDelivery');
    expect(result.rows[4].errors.carrierId).toMatch(/suspended/);
    expect(result.rows[5].errors.trackingNumber).toMatch(/already exists/);
    expect(result.rows[6].valid).toBe(true);
    expect(result.rows[7].errors.trackingNumber).toMatch(/Duplicate/);
    expect(result.validCount).toBe(1);
    expect(result.rows[0].line).toBe(2);
  });

  it('reports missing required columns', () => {
    const result = parseShipmentImport('customer,priority\nAcme,Low', { carriers, shipments });
    expect(result.ok).toBe(false);
    expect(result.missingColumns).toContain('origin_city');
  });
});
