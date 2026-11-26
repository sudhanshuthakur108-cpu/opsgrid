import { useMemo, useState } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { Modal, ModalBody } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { SelectInput, TextInput } from '../../components/ui/FormField';
import { StatusBadge } from '../../components/ui/Badge';
import { useOpsDispatch } from '../../context/hooks';
import { availableTransitions, getTransition } from '../../services/statusRules';
import { bulkChangeStatus, changeShipmentStatus } from '../../reducers/actions';
import { ALL_STATUSES, STATUS_EXCEPTION_MAP } from '../../data/constants';
import { useToast } from '../../components/ui/Toast';
import { pluralize } from '../../utils/format';

/**
 * Status workflow dialog.
 * - Normal lifecycle steps apply directly.
 * - Overrides (skipped steps, exceptional states, reversing a delivery) need
 *   an explicit acknowledgement.
 * - Invalid transitions are shown with the reason and never dispatched.
 */
export function StatusChangeDialog({ open, onClose, shipments, initialStatus = '' }) {
  const dispatch = useOpsDispatch();
  const toast = useToast();
  const single = shipments.length === 1 ? shipments[0] : null;
  const [to, setTo] = useState(initialStatus);
  const [note, setNote] = useState('');
  const [location, setLocation] = useState('');
  const [ack, setAck] = useState(false);

  const options = useMemo(() => {
    if (single) {
      const { normal, override } = availableTransitions(single.status);
      return [
        ...normal.map((s) => ({ value: s, label: `${s}` })),
        ...override.map((s) => ({ value: s, label: `${s} — requires confirmation` })),
      ];
    }
    return ALL_STATUSES.map((s) => ({ value: s, label: s }));
  }, [single]);

  const plan = useMemo(() => {
    if (!to) return null;
    const groups = { normal: [], override: [], invalid: [] };
    for (const s of shipments) {
      const t = getTransition(s.status, to);
      groups[t.kind].push({ s, reason: t.reason });
    }
    return groups;
  }, [to, shipments]);

  const applicable = plan ? plan.normal.length + (ack ? plan.override.length : 0) : 0;
  const needsAck = plan && plan.override.length > 0;
  const raisesException = to && STATUS_EXCEPTION_MAP[to];

  const submit = (e) => {
    e.preventDefault();
    if (!plan || applicable === 0) return;
    if (single) {
      dispatch(changeShipmentStatus({ id: single.id, to, note, location, confirmed: ack }));
      toast.success(`Status updated to ${to}`, single.trackingNumber);
    } else {
      const ids = [...plan.normal, ...(ack ? plan.override : [])].map((x) => x.s.id);
      dispatch(bulkChangeStatus({ ids, to, confirmed: ack, note }));
      const skipped = shipments.length - ids.length;
      toast.success(`${pluralize(ids.length, 'shipment')} moved to ${to}`, skipped ? `${skipped} skipped (transition not allowed)` : undefined);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={single ? `Update status · ${single.trackingNumber}` : `Update status · ${pluralize(shipments.length, 'shipment')}`}
      description="Every change is validated, recorded on the tracking timeline and logged to activity."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="status-form" disabled={!plan || applicable === 0}>
            {single ? 'Update status' : `Apply to ${pluralize(applicable, 'shipment')}`}
          </Button>
        </>
      }
    >
      <ModalBody>
        <form id="status-form" className="stack" onSubmit={submit}>
          {single && (
            <div className="row">
              <span className="muted">Current status</span>
              <StatusBadge status={single.status} />
            </div>
          )}
          {single && options.length === 0 ? (
            <div className="callout">
              <Info size={16} aria-hidden="true" />
              <span>
                <strong>{single.status}</strong> is a terminal status. No further transitions are allowed.
              </span>
            </div>
          ) : (
            <SelectInput label="New status" required value={to} onChange={(e) => { setTo(e.target.value); setAck(false); }} options={options} placeholder="Select status" data-autofocus />
          )}

          {plan && !single && (
            <ul className="list-plain stack" style={{ gap: 4, fontSize: 13 }}>
              <li>✓ {pluralize(plan.normal.length, 'shipment')} can move directly</li>
              {plan.override.length > 0 && <li>⚠ {pluralize(plan.override.length, 'shipment')} require an override confirmation</li>}
              {plan.invalid.length > 0 && <li className="subtle">✕ {pluralize(plan.invalid.length, 'shipment')} will be skipped — {plan.invalid[0].reason}</li>}
            </ul>
          )}

          {single && plan?.invalid.length > 0 && (
            <div className="callout callout--danger" role="alert">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{plan.invalid[0].reason}</span>
            </div>
          )}

          {needsAck && (
            <div className="callout callout--warning">
              <AlertTriangle size={16} aria-hidden="true" />
              <div className="stack" style={{ gap: 8 }}>
                <span>
                  {single ? plan.override[0].reason : 'Some selected shipments need an exceptional override.'}
                  {raisesException && ` An exception (${raisesException}) will be raised automatically.`}
                </span>
                <label className="check-row">
                  <input type="checkbox" className="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                  I confirm this exceptional status change
                </label>
              </div>
            </div>
          )}

          <TextInput label="Tracking note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional — shown on the tracking timeline" />
          {single && <TextInput label="Location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Optional — defaults based on status" />}
        </form>
      </ModalBody>
    </Modal>
  );
}
