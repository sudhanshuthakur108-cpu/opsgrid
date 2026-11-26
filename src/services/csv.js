import { ALL_STATUSES } from '../data/constants';
import { normaliseShipmentInput, validateShipmentInput } from './validation';
import { parseDateInput, toDate, toDateInput } from '../utils/dates';

/* ------------------------------------------------------------------ */
/* Generic RFC 4180-style CSV                                         */
/* ------------------------------------------------------------------ */

/** Parse CSV text into an array of string arrays. Handles quotes, escaped quotes, CRLF and embedded newlines. */
export function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const escapeCell = (value) => {
  if (value === null || value === undefined) return '';
  let s = String(value);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCSV(headers, rows) {
  return [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\r\n');
}

/* ------------------------------------------------------------------ */
/* Shipment import / export                                           */
/* ------------------------------------------------------------------ */

export const IMPORT_COLUMNS = [
  { key: 'tracking_number', required: false, hint: 'Optional — generated when empty' },
  { key: 'customer', required: true },
  { key: 'origin_city', required: true },
  { key: 'origin_region', required: true },
  { key: 'origin_country', required: true, hint: '2-letter code' },
  { key: 'destination_city', required: true },
  { key: 'destination_region', required: true },
  { key: 'destination_country', required: true, hint: '2-letter code' },
  { key: 'carrier', required: true, hint: 'Carrier code, id or name' },
  { key: 'priority', required: true, hint: 'Low | Standard | High | Critical' },
  { key: 'estimated_delivery', required: true, hint: 'YYYY-MM-DD' },
  { key: 'weight_kg', required: true },
  { key: 'pieces', required: true },
  { key: 'status', required: false, hint: 'Defaults to Created' },
  { key: 'reference', required: false },
];

const EXPORT_HEADERS = ['id', ...IMPORT_COLUMNS.map((c) => c.key), 'created_at', 'delivered_at'];

export function shipmentsToCSV(shipments, carriers) {
  const code = (id) => carriers.find((c) => c.id === id)?.code ?? id;
  const rows = shipments.map((s) => [
    s.id,
    s.trackingNumber,
    s.customer,
    s.origin.city,
    s.origin.region,
    s.origin.country,
    s.destination.city,
    s.destination.region,
    s.destination.country,
    code(s.carrierId),
    s.priority,
    toDateInput(s.estimatedDelivery),
    s.weightKg,
    s.pieces,
    s.status,
    s.reference ?? '',
    s.createdAt,
    s.deliveredAt ?? '',
  ]);
  return toCSV(EXPORT_HEADERS, rows);
}

export const importTemplateCSV = () =>
  toCSV(
    IMPORT_COLUMNS.map((c) => c.key),
    [['', 'Example Retail Co.', 'Chicago', 'IL', 'US', 'Denver', 'CO', 'US', 'NWF', 'Standard', toDateInput(new Date(Date.now() + 4 * 86400000)), '120.5', '4', 'Created', 'PO-10001']],
  );

const resolveCarrier = (value, carriers) => {
  const v = (value ?? '').trim().toLowerCase();
  if (!v) return null;
  return carriers.find((c) => c.code.toLowerCase() === v || c.id.toLowerCase() === v || c.name.toLowerCase() === v) ?? null;
};

/**
 * Parse and validate an import file. Every row is validated with the same
 * rules as the shipment form; rows are flagged individually so the preview
 * can show exactly what will and will not be imported.
 */
export function parseShipmentImport(text, { carriers, shipments }) {
  const table = parseCSV(text);
  if (!table.length) return { ok: false, error: 'The file is empty.', rows: [], missingColumns: [] };
  const headers = table[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  const missingColumns = IMPORT_COLUMNS.filter((c) => c.required && !headers.includes(c.key)).map((c) => c.key);
  if (missingColumns.length) {
    return { ok: false, error: `Missing required column${missingColumns.length > 1 ? 's' : ''}: ${missingColumns.join(', ')}`, rows: [], missingColumns };
  }
  const idx = Object.fromEntries(headers.map((h, i) => [h, i]));
  const get = (cells, key) => (idx[key] === undefined ? '' : (cells[idx[key]] ?? '').trim());
  const seenTracking = new Set();

  const rows = table.slice(1).map((cells, i) => {
    const line = i + 2;
    const carrier = resolveCarrier(get(cells, 'carrier'), carriers);
    const etaText = get(cells, 'estimated_delivery');
    const eta = parseDateInput(etaText) ?? (etaText ? toDate(etaText) : null);
    const statusRaw = get(cells, 'status');
    const status = statusRaw ? ALL_STATUSES.find((s) => s.toLowerCase() === statusRaw.toLowerCase()) ?? statusRaw : 'Created';
    const priorityRaw = get(cells, 'priority');
    const input = {
      trackingNumber: get(cells, 'tracking_number').toUpperCase(),
      customer: get(cells, 'customer'),
      originCity: get(cells, 'origin_city'),
      originRegion: get(cells, 'origin_region'),
      originCountry: get(cells, 'origin_country'),
      destinationCity: get(cells, 'destination_city'),
      destinationRegion: get(cells, 'destination_region'),
      destinationCountry: get(cells, 'destination_country'),
      carrierId: carrier?.id ?? '',
      priority: ['Low', 'Standard', 'High', 'Critical'].find((p) => p.toLowerCase() === priorityRaw.toLowerCase()) ?? priorityRaw,
      estimatedDelivery: eta ?? '',
      weightKg: get(cells, 'weight_kg'),
      pieces: get(cells, 'pieces'),
      status,
      reference: get(cells, 'reference'),
    };
    const { errors } = validateShipmentInput(input, { carriers, shipments });
    if (!carrier && get(cells, 'carrier')) errors.carrierId = `Unknown carrier "${get(cells, 'carrier')}"`;
    if (input.trackingNumber) {
      if (seenTracking.has(input.trackingNumber)) errors.trackingNumber = 'Duplicate tracking number in file.';
      seenTracking.add(input.trackingNumber);
    }
    const valid = Object.keys(errors).length === 0;
    return {
      line,
      input,
      carrierName: carrier?.name ?? get(cells, 'carrier'),
      errors,
      valid,
      record: valid ? { ...normaliseShipmentInput(input), status, reference: input.reference } : null,
    };
  });

  return { ok: true, rows, missingColumns: [], validCount: rows.filter((r) => r.valid).length, invalidCount: rows.filter((r) => !r.valid).length };
}
