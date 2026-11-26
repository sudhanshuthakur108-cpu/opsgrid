import { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileUp, XCircle } from 'lucide-react';
import { Modal, ModalBody } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { SegmentedControl } from '../../components/ui/Controls';
import { useCarriers, useOpsDispatch, useShipments } from '../../context/hooks';
import { IMPORT_COLUMNS, importTemplateCSV, parseShipmentImport } from '../../services/csv';
import { downloadFile } from '../../services/download';
import { importShipments } from '../../reducers/actions';
import { useToast } from '../../components/ui/Toast';
import { formatDate } from '../../utils/dates';
import { pluralize } from '../../utils/format';

const MAX_BYTES = 2 * 1024 * 1024;

/**
 * CSV import: choose/drop a file → every row is validated with the same rules
 * as the shipment form → preview highlights invalid rows with reasons →
 * only valid rows are imported, in one undoable action.
 */
export function ImportModal({ open, onClose }) {
  const { carriers } = useCarriers();
  const { shipments } = useShipments();
  const dispatch = useOpsDispatch();
  const toast = useToast();
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [dragging, setDragging] = useState(false);

  const handleText = (text, name) => {
    const parsed = parseShipmentImport(text, { carriers, shipments });
    setFileName(name);
    if (!parsed.ok) {
      setError(parsed.error);
      setResult(null);
      return;
    }
    if (!parsed.rows.length) {
      setError('The file has a header row but no data rows.');
      setResult(null);
      return;
    }
    setError('');
    setResult(parsed);
    setFilter(parsed.invalidCount ? 'invalid' : 'all');
  };

  const readFile = (file) => {
    if (!file) return;
    if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
      setError('Please choose a .csv file.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('File is larger than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => handleText(String(reader.result), file.name);
    reader.onerror = () => setError('The file could not be read.');
    reader.readAsText(file);
  };

  const confirmImport = () => {
    const rows = result.rows.filter((r) => r.valid).map((r) => r.record);
    dispatch(importShipments(rows, fileName));
    toast.success('Import complete', `${pluralize(rows.length, 'shipment')} imported${result.invalidCount ? `, ${result.invalidCount} invalid rows skipped` : ''}`);
    onClose();
  };

  const rows = result ? result.rows.filter((r) => filter === 'all' || (filter === 'invalid' ? !r.valid : r.valid)) : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Import shipments"
      description="Upload a CSV. Rows are validated before anything is imported."
      footer={
        <>
          <Button variant="ghost" icon={Download} onClick={() => downloadFile(importTemplateCSV(), 'opsgrid-import-template.csv')} className="grow" style={{ marginRight: 'auto' }}>
            Download template
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!result || result.validCount === 0} onClick={confirmImport}>
            {result ? `Import ${pluralize(result.validCount, 'valid row')}` : 'Import'}
          </Button>
        </>
      }
    >
      <ModalBody>
        <div className="stack">
          <div
            className="dropzone"
            data-dragging={dragging}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              readFile(e.dataTransfer.files?.[0]);
            }}
          >
            <FileUp size={22} aria-hidden="true" />
            <div>
              <strong>{fileName || 'Drop a CSV file here'}</strong>
              <div className="subtle" style={{ fontSize: 12 }}>
                Required columns: {IMPORT_COLUMNS.filter((c) => c.required).map((c) => c.key).join(', ')}
              </div>
            </div>
            <Button size="sm" onClick={() => inputRef.current?.click()} data-autofocus>
              Choose file
            </Button>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              aria-label="CSV file"
              onChange={(e) => {
                readFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          {error && (
            <div className="callout callout--danger" role="alert">
              <XCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <>
              <div className="row row--between row--wrap">
                <div className="row" style={{ gap: 16 }}>
                  <span className="row" style={{ gap: 6 }}>
                    <CheckCircle2 size={15} className="text-success" aria-hidden="true" /> {pluralize(result.validCount, 'valid row')}
                  </span>
                  <span className="row" style={{ gap: 6 }}>
                    <AlertTriangle size={15} className="text-danger" aria-hidden="true" /> {pluralize(result.invalidCount, 'invalid row')}
                  </span>
                </div>
                <SegmentedControl
                  label="Filter preview rows"
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: 'all', label: `All (${result.rows.length})` },
                    { value: 'valid', label: `Valid (${result.validCount})` },
                    { value: 'invalid', label: `Invalid (${result.invalidCount})` },
                  ]}
                />
              </div>
              <div className="table-wrap card" style={{ maxHeight: 360 }}>
                <table className="table">
                  <caption className="sr-only">Import preview</caption>
                  <thead>
                    <tr>
                      <th scope="col">Line</th>
                      <th scope="col">Result</th>
                      <th scope="col">Tracking</th>
                      <th scope="col">Customer</th>
                      <th scope="col">Route</th>
                      <th scope="col">Carrier</th>
                      <th scope="col">Priority</th>
                      <th scope="col">ETA</th>
                      <th scope="col">Issues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.line} data-invalid={!r.valid || undefined} className={r.valid ? '' : 'row-invalid'}>
                        <td className="tabular subtle">{r.line}</td>
                        <td>{r.valid ? <span className="badge badge--success">Valid</span> : <span className="badge badge--danger">Invalid</span>}</td>
                        <td className="mono">{r.input.trackingNumber || <span className="subtle">auto</span>}</td>
                        <td>{r.input.customer || '—'}</td>
                        <td>
                          {r.input.originCity || '?'} → {r.input.destinationCity || '?'}
                        </td>
                        <td>{r.carrierName || '—'}</td>
                        <td>{r.input.priority || '—'}</td>
                        <td>{r.input.estimatedDelivery ? formatDate(r.input.estimatedDelivery) : '—'}</td>
                        <td style={{ whiteSpace: 'normal', minWidth: 220 }}>
                          {r.valid ? (
                            <span className="subtle">—</span>
                          ) : (
                            <ul className="list-plain import-errors">
                              {Object.entries(r.errors).map(([field, msg]) => (
                                <li key={field}>
                                  <strong>{field}:</strong> {msg}
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length === 0 && <div className="empty empty--compact">No rows in this filter.</div>}
              </div>
            </>
          )}
        </div>
      </ModalBody>
    </Modal>
  );
}
