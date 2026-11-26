import { useState } from 'react';
import { Info } from 'lucide-react';
import { Modal, ModalBody } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { SelectInput, TextArea } from '../../components/ui/FormField';
import { useExceptions, useOpsDispatch } from '../../context/hooks';
import { createException } from '../../reducers/actions';
import { EXCEPTION_CATEGORIES, EXCEPTION_CATEGORY, EXCEPTION_STATUS, OPS_OWNERS, SEVERITIES } from '../../data/constants';
import { severityFor } from '../../services/exceptionRules';
import { validateExceptionInput } from '../../services/validation';
import { useToast } from '../../components/ui/Toast';

/** Manually raise an exception (e.g. damage or missing scans, which no status change produces). */
export function ReportExceptionModal({ open, onClose, shipment }) {
  const dispatch = useOpsDispatch();
  const toast = useToast();
  const { byShipment } = useExceptions();
  const [form, setForm] = useState({
    category: EXCEPTION_CATEGORY.DAMAGED,
    severity: severityFor(EXCEPTION_CATEGORY.DAMAGED, shipment.priority),
    description: '',
    ownerId: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const { errors } = validateExceptionInput(form);
  const shown = submitted ? errors : {};
  const duplicate = (byShipment.get(shipment.id) ?? []).find((x) => x.category === form.category && x.status !== EXCEPTION_STATUS.RESOLVED);

  const submit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    dispatch(createException({ shipmentId: shipment.id, ...form, ownerId: form.ownerId || null }));
    toast.success(duplicate ? `Added to ${duplicate.id}` : 'Exception raised', `${form.category} · ${shipment.trackingNumber}`);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Report exception · ${shipment.trackingNumber}`}
      description="The exception is linked to this shipment and logged on its timeline."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="report-exception">Raise exception</Button>
        </>
      }
    >
      <ModalBody>
        <form id="report-exception" className="stack" onSubmit={submit} noValidate>
          <div className="form-grid">
            <SelectInput
              label="Category"
              required
              value={form.category}
              options={EXCEPTION_CATEGORIES}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value, severity: severityFor(e.target.value, shipment.priority) }))}
              error={shown.category}
              data-autofocus
            />
            <SelectInput label="Severity" required value={form.severity} options={SEVERITIES} onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value }))} error={shown.severity} hint="Suggested from category and priority" />
            <SelectInput label="Assign to" value={form.ownerId} options={OPS_OWNERS.map((o) => ({ value: o.id, label: `${o.name} · ${o.team}` }))} placeholder="Unassigned" onChange={(e) => setForm((f) => ({ ...f, ownerId: e.target.value }))} className="span-all" />
            <TextArea label="Description" required value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} error={shown.description} className="span-all" placeholder="What happened, where, and what has been done so far?" />
          </div>
          {duplicate && (
            <div className="callout callout--info">
              <Info size={16} aria-hidden="true" />
              <span>
                <strong>{duplicate.id}</strong> is already open for this category. Your description will be added to its history instead of creating a duplicate.
              </span>
            </div>
          )}
        </form>
      </ModalBody>
    </Modal>
  );
}
