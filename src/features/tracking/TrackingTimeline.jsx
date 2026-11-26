import { memo } from 'react';
import {
  AlertTriangle,
  Check,
  CircleDot,
  Home,
  MapPin,
  Package,
  PackageCheck,
  RotateCcw,
  StickyNote,
  Truck,
  XCircle,
} from 'lucide-react';
import { LIFECYCLE, SHIPMENT_STATUS as S } from '../../data/constants';
import { formatDateTime, formatRelative } from '../../utils/dates';
import { SimulatedBadge, StatusBadge } from '../../components/ui/Badge';

const STATUS_ICON = {
  [S.CREATED]: [Package, ''],
  [S.PICKED_UP]: [PackageCheck, ''],
  [S.IN_TRANSIT]: [Truck, ''],
  [S.OUT_FOR_DELIVERY]: [Home, ''],
  [S.DELIVERED]: [Check, 'success'],
  [S.DELAYED]: [AlertTriangle, 'warning'],
  [S.FAILED_DELIVERY]: [XCircle, 'danger'],
  [S.ADDRESS_ISSUE]: [MapPin, 'warning'],
  [S.RETURNED]: [RotateCcw, 'danger'],
};

/** Tracking event timeline (newest first). Re-renders whenever the shipment's events change in state. */
export const TrackingTimeline = memo(function TrackingTimeline({ events }) {
  const ordered = [...events].reverse();
  const latestStatusId = ordered.find((e) => e.type === 'status')?.id;
  return (
    <ol className="timeline" aria-label="Tracking events, newest first">
      {ordered.map((e) => {
        let Icon = CircleDot;
        let tone = '';
        if (e.type === 'status') [Icon, tone] = STATUS_ICON[e.status] ?? [CircleDot, ''];
        else if (e.type === 'scan') Icon = MapPin;
        else if (e.type === 'exception') [Icon, tone] = [AlertTriangle, 'warning'];
        else Icon = StickyNote;
        const current = e.id === latestStatusId;
        const nodeClass = current && !tone ? 'timeline__node--current' : tone ? `timeline__node--${tone}` : e.type !== 'status' ? 'timeline__node--note' : '';
        return (
          <li key={e.id} className="timeline__item">
            <span className={`timeline__node ${nodeClass}`} aria-hidden="true">
              <Icon size={13} />
            </span>
            <div className="timeline__content">
              <div className="timeline__title">
                {e.type === 'status' ? <StatusBadge status={e.status} /> : <span className="subtle" style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{e.type === 'scan' ? 'Scan' : e.type === 'exception' ? 'Exception' : 'Note'}</span>}
                <span>{e.description}</span>
                {e.simulated && <SimulatedBadge />}
                {e.override && <span className="badge badge--outline" title="Applied with an exceptional-override confirmation">Override</span>}
                {current && <span className="sr-only">(current status)</span>}
              </div>
              <div className="timeline__meta">
                {e.location && <>{e.location} · </>}
                <time dateTime={e.timestamp} title={formatRelative(e.timestamp)}>{formatDateTime(e.timestamp)}</time>
                {e.actor && <> · {e.actor}</>}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
});

/** Lifecycle progress bar with an exception marker when off the happy path. */
export const RouteProgress = memo(function RouteProgress({ shipment }) {
  const reached = shipment.events.reduce((m, e) => (e.type === 'status' ? Math.max(m, LIFECYCLE.indexOf(e.status)) : m), 0);
  const exceptional = !LIFECYCLE.includes(shipment.status);
  const delivered = shipment.status === S.DELIVERED;
  return (
    <div className="route">
      <div className="route__ends">
        <div>
          <div className="subtle" style={{ fontSize: 12 }}>Origin</div>
          <div className="route__city">{shipment.origin.city}</div>
          <div className="subtle">{shipment.origin.region}, {shipment.origin.country}</div>
        </div>
        <div className="route__line" aria-hidden="true">
          <span className="route__line-fill" style={{ width: `${delivered ? 100 : (reached / (LIFECYCLE.length - 1)) * 100}%` }} data-tone={exceptional ? 'warning' : delivered ? 'success' : 'primary'} />
          <Truck size={16} className="route__truck" style={{ left: `${delivered ? 100 : (reached / (LIFECYCLE.length - 1)) * 100}%` }} />
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="subtle" style={{ fontSize: 12 }}>Destination</div>
          <div className="route__city">{shipment.destination.city}</div>
          <div className="subtle">{shipment.destination.region}, {shipment.destination.country}</div>
        </div>
      </div>
      <ol className="steps" aria-label="Lifecycle progress">
        {LIFECYCLE.map((step, i) => {
          const done = i <= reached;
          const isCurrent = !exceptional && step === shipment.status;
          return (
            <li key={step} className="steps__item" data-done={done} data-current={isCurrent || undefined} aria-current={isCurrent ? 'step' : undefined}>
              <span className="steps__dot" aria-hidden="true">{done ? <Check size={10} /> : null}</span>
              <span>{step}</span>
            </li>
          );
        })}
      </ol>
      {exceptional && (
        <div className={`callout ${shipment.status === S.RETURNED || shipment.status === S.FAILED_DELIVERY ? 'callout--danger' : 'callout--warning'}`}>
          <AlertTriangle size={16} aria-hidden="true" />
          <span>
            Currently <strong>{shipment.status}</strong> after reaching <strong>{LIFECYCLE[reached]}</strong>.
          </span>
        </div>
      )}
    </div>
  );
});
