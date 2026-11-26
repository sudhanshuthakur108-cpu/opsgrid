import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightLeft, Mail, Phone } from 'lucide-react';
import { Modal, ModalBody, ConfirmDialog } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { SelectInput, TextInput } from '../../components/ui/FormField';
import { PriorityTag, StatusBadge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { useCarriers, useOpsDispatch } from '../../context/hooks';
import { reallocateShipments, setCarrierStatus } from '../../reducers/actions';
import { CARRIER_STATUSES, isActiveStatus } from '../../data/constants';
import { formatDate } from '../../utils/dates';
import { formatDays, formatNumber, formatPercent, pluralize } from '../../utils/format';
import { useToast } from '../../components/ui/Toast';

/** Carrier profile: status management, metrics, assigned shipments and reallocation. */
export function CarrierDrawer({ carrier, metrics, shipments, onClose }) {
  const dispatch = useOpsDispatch();
  const toast = useToast();
  const { carriers } = useCarriers();
  const active = useMemo(() => shipments.filter((s) => isActiveStatus(s.status)), [shipments]);
  const [selected, setSelected] = useState(() => new Set());
  const [target, setTarget] = useState('');
  const [pendingStatus, setPendingStatus] = useState(null);
  const [reason, setReason] = useState('');
  const utilisation = carrier.weeklyCapacity ? active.length / carrier.weeklyCapacity : null;

  const toggle = (id) => setSelected((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allSelected = active.length > 0 && selected.size === active.length;

  const applyStatus = (status) => {
    dispatch(setCarrierStatus(carrier.id, status, reason));
    toast.success(`${carrier.name} is now ${status}`);
    setPendingStatus(null);
    setReason('');
  };

  const reallocate = () => {
    const to = carriers.find((c) => c.id === target);
    dispatch(reallocateShipments({ fromId: carrier.id, toId: target, shipmentIds: [...selected] }));
    toast.success(`${pluralize(selected.size, 'shipment')} reallocated`, `to ${to?.name}`);
    setSelected(new Set());
    setTarget('');
  };

  return (
    <Modal open variant="drawer" onClose={onClose} title={carrier.name} description={`${carrier.code} · ${carrier.mode} · HQ ${carrier.hq} · contract since ${formatDate(carrier.contractSince, 'MMM yyyy')}`}>
      <ModalBody>
        <div className="stack" style={{ gap: 20 }}>
          <div className="row row--between row--wrap">
            <StatusBadge status={carrier.status} />
            <label className="row" style={{ gap: 8 }}>
              <span className="subtle">Change status</span>
              <select className="select select--sm" style={{ width: 140 }} value={carrier.status} onChange={(e) => (e.target.value === 'Active' ? applyStatus('Active') : setPendingStatus(e.target.value))}>
                {CARRIER_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="metric-grid">
            <Metric label="Shipments" value={formatNumber(metrics.total)} />
            <Metric label="Active" value={formatNumber(metrics.active)} />
            <Metric label="On-time" value={formatPercent(metrics.onTimeRate, 0)} />
            <Metric label="Success" value={formatPercent(metrics.successRate, 0)} />
            <Metric label="Avg transit" value={formatDays(metrics.avgDeliveryDays)} sub={`SLA ${carrier.slaDays} d`} />
            <Metric label="Open exceptions" value={formatNumber(metrics.exceptionsOpen)} />
          </div>

          <div className="stack" style={{ gap: 8 }}>
            <div className="row row--between">
              <span className="form-section__title">Capacity utilisation</span>
              <span className="subtle tabular">{formatNumber(active.length)} / {formatNumber(carrier.weeklyCapacity)} weekly</span>
            </div>
            <div className="progress" role="progressbar" aria-valuenow={Math.round((utilisation ?? 0) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Capacity utilisation">
              <div className={`progress__bar ${utilisation > 0.9 ? 'progress__bar--danger' : utilisation > 0.7 ? 'progress__bar--warning' : ''}`} style={{ width: `${Math.min(1, utilisation ?? 0) * 100}%` }} />
            </div>
          </div>

          <dl className="dl">
            <dt>Contact</dt>
            <dd>{carrier.contact.name}</dd>
            <dt>Email</dt>
            <dd><a href={`mailto:${carrier.contact.email}`} className="row" style={{ gap: 6, display: 'inline-flex' }}><Mail size={13} aria-hidden="true" />{carrier.contact.email}</a></dd>
            <dt>Phone</dt>
            <dd className="row" style={{ gap: 6 }}><Phone size={13} aria-hidden="true" />{carrier.contact.phone}</dd>
            <dt>Regions</dt>
            <dd>{carrier.regions.join(', ')}</dd>
          </dl>

          <div className="stack" style={{ gap: 10 }}>
            <div className="row row--between">
              <span className="form-section__title">Active shipments ({active.length})</span>
              {active.length > 0 && (
                <label className="check-row" style={{ fontSize: 12 }}>
                  <input type="checkbox" className="checkbox" checked={allSelected} onChange={(e) => setSelected(e.target.checked ? new Set(active.map((s) => s.id)) : new Set())} />
                  Select all
                </label>
              )}
            </div>
            {active.length === 0 ? (
              <EmptyState compact title="No active shipments" description="Nothing is currently allocated to this carrier." />
            ) : (
              <>
                <ul className="list-plain card" style={{ maxHeight: 280, overflowY: 'auto' }}>
                  {active.map((s) => (
                    <li key={s.id} className="list-row">
                      <input type="checkbox" className="checkbox" checked={selected.has(s.id)} onChange={() => toggle(s.id)} aria-label={`Select ${s.trackingNumber}`} />
                      <div className="list-row__main">
                        <Link to={`/shipments/${s.id}`} className="cell-link mono">{s.trackingNumber}</Link>
                        <div className="list-row__sub">{s.customer} · ETA {formatDate(s.estimatedDelivery)}</div>
                      </div>
                      <PriorityTag priority={s.priority} />
                      <StatusBadge status={s.status} />
                    </li>
                  ))}
                </ul>
                <div className="row row--wrap allocation-bar">
                  <SelectInput
                    aria-label="Reallocate to carrier"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    placeholder="Reallocate to…"
                    options={carriers.filter((c) => c.id !== carrier.id).map((c) => ({ value: c.id, label: `${c.name}${c.status !== 'Active' ? ` (${c.status})` : ''}`, disabled: c.status === 'Suspended' }))}
                    className="grow"
                  />
                  <Button variant="primary" icon={ArrowRightLeft} disabled={!target || selected.size === 0} onClick={reallocate}>
                    Reallocate {selected.size || ''}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </ModalBody>
      <ConfirmDialog
        open={Boolean(pendingStatus)}
        tone={pendingStatus === 'Suspended' ? 'danger' : 'warning'}
        title={`Set ${carrier.name} to ${pendingStatus}?`}
        description={pendingStatus === 'Suspended' ? `Suspended carriers cannot receive new shipments. ${active.length} active shipments remain allocated until you reallocate them.` : 'Probation flags the carrier for performance review. It can still receive shipments.'}
        confirmLabel={`Set ${pendingStatus}`}
        onCancel={() => setPendingStatus(null)}
        onConfirm={() => applyStatus(pendingStatus)}
      >
        <TextInput label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Recorded in the activity log" />
      </ConfirmDialog>
    </Modal>
  );
}

function Metric({ label, value, sub }) {
  return (
    <div className="metric">
      <div className="metric__label">{label}</div>
      <div className="metric__value tabular">{value}</div>
      {sub && <div className="metric__sub">{sub}</div>}
    </div>
  );
}
