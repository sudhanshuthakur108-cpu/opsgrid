import { useMemo, useState } from 'react';
import { Modal, ModalBody } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { SelectInput, TextArea, TextInput } from '../../components/ui/FormField';
import { useCarriers, useOpsDispatch, useShipments } from '../../context/hooks';
import { normaliseShipmentInput, validateShipmentInput } from '../../services/validation';
import { createShipment, updateShipment } from '../../reducers/actions';
import { PRIORITIES } from '../../data/constants';
import { CITIES } from '../../data/seed/reference';
import { addDays, toDateInput, parseDateInput } from '../../utils/dates';
import { useToast } from '../../components/ui/Toast';

const toForm = (s) =>
  s
    ? {
        trackingNumber: s.trackingNumber,
        customer: s.customer,
        reference: s.reference ?? '',
        originCity: s.origin.city,
        originRegion: s.origin.region,
        originCountry: s.origin.country,
        destinationCity: s.destination.city,
        destinationRegion: s.destination.region,
        destinationCountry: s.destination.country,
        carrierId: s.carrierId,
        priority: s.priority,
        estimatedDelivery: toDateInput(s.estimatedDelivery),
        weightKg: String(s.weightKg),
        pieces: String(s.pieces),
        notes: s.notes ?? '',
      }
    : {
        trackingNumber: '',
        customer: '',
        reference: '',
        originCity: '',
        originRegion: '',
        originCountry: 'US',
        destinationCity: '',
        destinationRegion: '',
        destinationCountry: 'US',
        carrierId: '',
        priority: 'Standard',
        estimatedDelivery: toDateInput(addDays(new Date(), 4)),
        weightKg: '',
        pieces: '1',
        notes: '',
      };

/**
 * Create / edit shipment form. Uses the same validation rules as the CSV
 * importer and the reducer guards, so every entry path enforces one policy.
 * Status is intentionally not editable here — it changes only through the
 * validated status workflow.
 */
export function ShipmentFormModal({ open, onClose, shipment = null, onSaved }) {
  const { carriers } = useCarriers();
  const { shipments } = useShipments();
  const dispatch = useOpsDispatch();
  const toast = useToast();
  const [form, setForm] = useState(() => toForm(shipment));
  const [submitted, setSubmitted] = useState(false);
  const editing = Boolean(shipment);

  const input = useMemo(() => ({ ...form, estimatedDelivery: parseDateInput(form.estimatedDelivery) ?? '' }), [form]);
  const { errors } = useMemo(
    () => validateShipmentInput(input, { carriers, shipments, editingId: shipment?.id ?? null, requireFutureEta: !editing }),
    [input, carriers, shipments, shipment, editing],
  );
  const shown = submitted ? errors : {};

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const pickCity = (side) => (e) => {
    const value = e.target.value;
    const match = CITIES.find((c) => c.city.toLowerCase() === value.toLowerCase());
    setForm((f) => ({
      ...f,
      [`${side}City`]: value,
      ...(match ? { [`${side}Region`]: match.region, [`${side}Country`]: match.country } : {}),
    }));
  };

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) {
      const first = Object.keys(errors)[0];
      document.querySelector(`[name="${first}"]`)?.focus();
      return;
    }
    const fields = { ...normaliseShipmentInput(input), reference: form.reference.trim() };
    if (editing) {
      if (!fields.trackingNumber) fields.trackingNumber = shipment.trackingNumber;
      dispatch(updateShipment(shipment.id, fields));
      toast.success('Shipment updated', fields.trackingNumber);
    } else {
      const action = createShipment(fields);
      dispatch(action);
      toast.success('Shipment created', `${action.payload.fields.trackingNumber} · ${fields.customer}`);
    }
    onSaved?.();
    onClose();
  };

  const carrierOptions = carriers.map((c) => ({
    value: c.id,
    label: `${c.name} (${c.code}) · ${c.mode}${c.status !== 'Active' ? ` — ${c.status}` : ''}`,
    disabled: c.status === 'Suspended' && c.id !== shipment?.carrierId,
  }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? `Edit ${shipment.trackingNumber}` : 'Create shipment'}
      description={editing ? 'Status changes are made from the shipment detail view.' : 'New shipments start in the Created status.'}
      footer={
        <>
          {submitted && Object.keys(errors).length > 0 && (
            <span className="field__error grow" role="alert">
              Fix {Object.keys(errors).length} field{Object.keys(errors).length === 1 ? '' : 's'} to continue.
            </span>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="shipment-form">
            {editing ? 'Save changes' : 'Create shipment'}
          </Button>
        </>
      }
    >
      <ModalBody>
        <form id="shipment-form" onSubmit={onSubmit} noValidate>
          <datalist id="known-cities">
            {CITIES.map((c) => (
              <option key={c.city} value={c.city}>{`${c.region}, ${c.country}`}</option>
            ))}
          </datalist>
          <div className="form-section">
            <div className="form-section__title">Customer</div>
            <div className="form-grid">
              <TextInput label="Customer" name="customer" required value={form.customer} onChange={set('customer')} error={shown.customer} placeholder="e.g. Halcyon Outfitters" data-autofocus autoComplete="organization" />
              <TextInput label="Customer reference" name="reference" value={form.reference} onChange={set('reference')} placeholder="PO-10001" hint="Optional" />
              <TextInput
                label="Tracking number"
                name="trackingNumber"
                value={form.trackingNumber}
                onChange={(e) => setForm((f) => ({ ...f, trackingNumber: e.target.value.toUpperCase() }))}
                error={shown.trackingNumber}
                hint={editing ? undefined : 'Leave empty to generate one'}
                placeholder="OG0000000000"
                className="mono"
              />
            </div>
          </div>

          {['origin', 'destination'].map((side) => (
            <div className="form-section" key={side}>
              <div className="form-section__title">{side === 'origin' ? 'Origin' : 'Destination'}</div>
              <div className="form-grid form-grid--3">
                <TextInput label="City" name={`${side}City`} required list="known-cities" value={form[`${side}City`]} onChange={pickCity(side)} error={shown[`${side}City`]} autoComplete="off" />
                <TextInput label="Region / state" name={`${side}Region`} required value={form[`${side}Region`]} onChange={set(`${side}Region`)} error={shown[`${side}Region`]} />
                <TextInput label="Country" name={`${side}Country`} required maxLength={2} value={form[`${side}Country`]} onChange={(e) => setForm((f) => ({ ...f, [`${side}Country`]: e.target.value.toUpperCase() }))} error={shown[`${side}Country`]} hint="ISO code, e.g. US" />
              </div>
            </div>
          ))}

          <div className="form-section">
            <div className="form-section__title">Service</div>
            <div className="form-grid">
              <SelectInput label="Carrier" name="carrierId" required value={form.carrierId} onChange={set('carrierId')} options={carrierOptions} placeholder="Select a carrier" error={shown.carrierId} className="span-all" />
              <SelectInput label="Priority" name="priority" required value={form.priority} onChange={set('priority')} options={PRIORITIES} error={shown.priority} />
              <TextInput label="Estimated delivery" name="estimatedDelivery" type="date" required value={form.estimatedDelivery} onChange={set('estimatedDelivery')} error={shown.estimatedDelivery} />
              <TextInput label="Weight (kg)" name="weightKg" type="number" min="0.1" step="0.1" required value={form.weightKg} onChange={set('weightKg')} error={shown.weightKg} inputMode="decimal" />
              <TextInput label="Pieces" name="pieces" type="number" min="1" step="1" required value={form.pieces} onChange={set('pieces')} error={shown.pieces} inputMode="numeric" />
              <TextArea label="Notes" name="notes" value={form.notes} onChange={set('notes')} className="span-all" rows={2} placeholder="Handling instructions, dock hours…" />
            </div>
          </div>
        </form>
      </ModalBody>
    </Modal>
  );
}
