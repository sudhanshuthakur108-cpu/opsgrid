import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Mail, Phone, Send } from 'lucide-react';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { PriorityTag, SeverityTag, StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { useOpsDispatch } from '../../context/hooks';
import { addShipmentNote } from '../../reducers/actions';
import { ownerName } from '../../data/constants';
import { formatDate, formatDateTime, formatRelative } from '../../utils/dates';
import { formatDays, formatLocationFull, formatWeight } from '../../utils/format';
import { daysLate, deliveryDurationDays, isOverdue } from '../../services/analytics';
import { useToast } from '../../components/ui/Toast';

export const ShipmentOverview = memo(function ShipmentOverview({ shipment, now }) {
  const late = daysLate(shipment);
  const overdue = isOverdue(shipment, now);
  return (
    <Card>
      <CardHeader title="Shipment overview" />
      <div className="card__body">
        <dl className="dl">
          <dt>Status</dt>
          <dd><StatusBadge status={shipment.status} /></dd>
          <dt>Customer</dt>
          <dd>{shipment.customer}</dd>
          {shipment.reference && (
            <>
              <dt>Reference</dt>
              <dd className="mono">{shipment.reference}</dd>
            </>
          )}
          <dt>Priority</dt>
          <dd><PriorityTag priority={shipment.priority} /></dd>
          <dt>Origin</dt>
          <dd>{formatLocationFull(shipment.origin)}</dd>
          <dt>Destination</dt>
          <dd>{formatLocationFull(shipment.destination)}</dd>
          <dt>Est. delivery</dt>
          <dd>
            {formatDateTime(shipment.estimatedDelivery)}
            {overdue && <span className="badge badge--danger" style={{ marginLeft: 8 }}>Overdue</span>}
          </dd>
          {shipment.deliveredAt && (
            <>
              <dt>Delivered</dt>
              <dd>
                {formatDateTime(shipment.deliveredAt)}{' '}
                {late !== null && (
                  <span className={`badge ${late <= 0 ? 'badge--success' : 'badge--warning'}`}>{late <= 0 ? 'On time' : `${formatDays(late)} late`}</span>
                )}
              </dd>
              <dt>Transit time</dt>
              <dd>{formatDays(deliveryDurationDays(shipment))}</dd>
            </>
          )}
          <dt>Weight · pieces</dt>
          <dd>{formatWeight(shipment.weightKg)} · {shipment.pieces} pcs</dd>
          <dt>Created</dt>
          <dd>{formatDateTime(shipment.createdAt)}</dd>
          <dt>Last update</dt>
          <dd>{formatRelative(shipment.updatedAt, now)}</dd>
          {shipment.notes && (
            <>
              <dt>Notes</dt>
              <dd>{shipment.notes}</dd>
            </>
          )}
        </dl>
      </div>
    </Card>
  );
});

export const CarrierInfo = memo(function CarrierInfo({ carrier }) {
  if (!carrier) return null;
  return (
    <Card>
      <CardHeader title="Carrier" actions={<Link to={`/carriers?carrier=${carrier.id}`} className="btn btn--ghost btn--sm">Profile</Link>} />
      <div className="card__body stack" style={{ gap: 10 }}>
        <div className="row row--between">
          <div>
            <div style={{ fontWeight: 600 }}>{carrier.name}</div>
            <div className="subtle">{carrier.code} · {carrier.mode} · SLA {carrier.slaDays} days</div>
          </div>
          <StatusBadge status={carrier.status} />
        </div>
        <div className="stack" style={{ gap: 4, fontSize: 13 }}>
          <span>{carrier.contact.name}</span>
          <a href={`mailto:${carrier.contact.email}`} className="row" style={{ gap: 6 }}><Mail size={13} aria-hidden="true" /> {carrier.contact.email}</a>
          <span className="row subtle" style={{ gap: 6 }}><Phone size={13} aria-hidden="true" /> {carrier.contact.phone}</span>
        </div>
      </div>
    </Card>
  );
});

export const RelatedExceptions = memo(function RelatedExceptions({ exceptions, onReport }) {
  return (
    <Card>
      <CardHeader title="Exceptions" subtitle={`${exceptions.length} linked`} actions={onReport && <Button size="sm" icon={AlertTriangle} onClick={onReport}>Report</Button>} />
      <div className="card__body--flush">
        {exceptions.length === 0 ? (
          <EmptyState compact icon={CheckCircle2} title="No exceptions" description="Nothing has gone wrong with this shipment." />
        ) : (
          <ul className="list-plain">
            {[...exceptions].reverse().map((x) => (
              <li key={x.id}>
                <Link to={`/exceptions?selected=${x.id}`} className="list-row">
                  <SeverityTag severity={x.severity} />
                  <div className="list-row__main">
                    <div className="list-row__title">{x.category}</div>
                    <div className="list-row__sub">
                      {x.id} · {ownerName(x.ownerId)} · {formatDate(x.createdAt)}
                    </div>
                  </div>
                  <StatusBadge status={x.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
});

/** Status-change history (status events only, with from → to). */
export const StatusHistory = memo(function StatusHistory({ events }) {
  const rows = [];
  let prev = null;
  for (const e of events) {
    if (e.type !== 'status') continue;
    rows.push({ ...e, from: prev });
    prev = e.status;
  }
  return (
    <div className="table-wrap">
      <table className="table">
        <caption className="sr-only">Status change history</caption>
        <thead>
          <tr>
            <th scope="col">Changed</th>
            <th scope="col">From</th>
            <th scope="col">To</th>
            <th scope="col">By</th>
          </tr>
        </thead>
        <tbody>
          {[...rows].reverse().map((r) => (
            <tr key={r.id}>
              <td className="tabular">{formatDateTime(r.timestamp)}</td>
              <td>{r.from ? <StatusBadge status={r.from} /> : <span className="subtle">—</span>}</td>
              <td>
                <StatusBadge status={r.status} /> {r.override && <span className="badge badge--outline">Override</span>}
              </td>
              <td className="subtle">{r.actor}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});

export function AddNoteForm({ shipmentId }) {
  const dispatch = useOpsDispatch();
  const toast = useToast();
  const [note, setNote] = useState('');
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        if (!note.trim()) return;
        dispatch(addShipmentNote(shipmentId, note));
        setNote('');
        toast.success('Note added to timeline');
      }}
    >
      <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a tracking note…" aria-label="Tracking note" maxLength={240} />
      <Button type="submit" icon={Send} disabled={!note.trim()}>Add</Button>
    </form>
  );
}
