import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Clock, ExternalLink, Info, Radar, RefreshCcw, Search, SearchX } from 'lucide-react';
import { differenceInCalendarDays } from 'date-fns';
import { PageHeader } from '../shared/PageHeader';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { SeverityTag, StatusBadge } from '../../components/ui/Badge';
import { Tabs } from '../../components/ui/Controls';
import { useCarriers, useExceptions, useShipments, useUI } from '../../context/hooks';
import { EXCEPTION_STATUS, SHIPMENT_STATUS as S, isActiveStatus } from '../../data/constants';
import { formatDate, formatDateTime, formatRelative, toDate } from '../../utils/dates';
import { useNow } from '../../hooks/useNow';
import { isOverdue } from '../../services/analytics';
import { RouteProgress, TrackingTimeline } from './TrackingTimeline';
import { CarrierInfo, StatusHistory } from '../shipments/ShipmentPanels';
import { StatusChangeDialog } from '../shipments/StatusChangeDialog';

function etaSummary(s, now) {
  if (s.status === S.DELIVERED) return { tone: 'success', text: `Delivered ${formatRelative(s.deliveredAt, now)}` };
  if (s.status === S.RETURNED) return { tone: 'danger', text: 'Returned to sender' };
  const eta = toDate(s.estimatedDelivery);
  const days = differenceInCalendarDays(eta, now);
  if (isOverdue(s, now)) return { tone: 'danger', text: `Overdue — ETA was ${formatDate(eta)}` };
  if (days === 0) return { tone: 'primary', text: 'Arriving today' };
  if (days === 1) return { tone: 'primary', text: 'Arriving tomorrow' };
  return { tone: 'primary', text: `Arriving in ${days} days` };
}

export default function TrackingPage() {
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') ?? '').trim();
  const [draft, setDraft] = useState(q);
  const { shipments } = useShipments();
  const { byShipment } = useExceptions();
  const { byId: carriersById } = useCarriers();
  const { live } = useUI();
  const now = useNow(30000);
  const [tab, setTab] = useState('timeline');
  const [statusOpen, setStatusOpen] = useState(false);

  useEffect(() => setDraft(q), [q]);

  const { match, candidates } = useMemo(() => {
    if (!q) return { match: null, candidates: [] };
    const needle = q.toUpperCase();
    const exact = shipments.find((s) => s.trackingNumber === needle || s.id === needle);
    if (exact) return { match: exact, candidates: [] };
    const partial = shipments.filter((s) => s.trackingNumber.includes(needle) || s.reference?.toUpperCase() === needle).slice(0, 10);
    return { match: partial.length === 1 ? partial[0] : null, candidates: partial.length === 1 ? [] : partial };
  }, [q, shipments]);

  const recent = useMemo(
    () => shipments.filter((s) => isActiveStatus(s.status)).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).slice(0, 8),
    [shipments],
  );

  const submit = (e) => {
    e.preventDefault();
    setParams(draft.trim() ? { q: draft.trim().toUpperCase() } : {});
  };

  const exceptions = match ? byShipment.get(match.id) ?? [] : [];
  const openExceptions = exceptions.filter((x) => x.status !== EXCEPTION_STATUS.RESOLVED);
  const eta = match ? etaSummary(match, now) : null;

  return (
    <div className="page">
      <PageHeader title="Shipment tracking" description="Look up any shipment by tracking number to see its full event timeline." />

      <Card>
        <form className="card__body row row--wrap" onSubmit={submit} role="search">
          <div className="input-icon" style={{ flex: 1, minWidth: 240 }}>
            <Search size={15} aria-hidden="true" />
            <input className="input mono" style={{ height: 40, fontSize: 15 }} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Enter tracking number, e.g. OG4815162342" aria-label="Tracking number" autoComplete="off" spellCheck={false} />
          </div>
          <Button variant="primary" type="submit" icon={Radar} style={{ height: 40 }}>Track</Button>
        </form>
        <div className="callout" style={{ margin: '0 16px 16px', fontSize: 12 }}>
          <Info size={14} aria-hidden="true" />
          <span>
            Tracking events come from this workspace&apos;s local data. OPSGRID does not connect to live carrier APIs; when live mode is on, new events are <strong>simulated</strong> and labelled as such.
          </span>
        </div>
      </Card>

      {!q && (
        <Card>
          <CardHeader title="Recently updated active shipments" subtitle="Select one to view its timeline" />
          <div className="card__body--flush">
            <ul className="list-plain">
              {recent.map((s) => (
                <li key={s.id}>
                  <Link to={`/tracking?q=${s.trackingNumber}`} className="list-row">
                    <span className="mono" style={{ fontWeight: 500 }}>{s.trackingNumber}</span>
                    <div className="list-row__main">
                      <div className="list-row__sub">{s.customer} · {s.origin.city} → {s.destination.city}</div>
                    </div>
                    <span className="subtle hide-sm">{formatRelative(s.updatedAt, now)}</span>
                    <StatusBadge status={s.status} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      )}

      {q && !match && (
        <Card>
          {candidates.length ? (
            <>
              <CardHeader title={`${candidates.length} partial matches for “${q}”`} />
              <ul className="list-plain">
                {candidates.map((s) => (
                  <li key={s.id}>
                    <Link to={`/tracking?q=${s.trackingNumber}`} className="list-row">
                      <span className="mono">{s.trackingNumber}</span>
                      <div className="list-row__main list-row__sub">{s.customer}</div>
                      <StatusBadge status={s.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <EmptyState icon={SearchX} title={`No shipment found for “${q}”`} description="Check the tracking number and try again. Tracking numbers start with OG followed by 10 digits." />
          )}
        </Card>
      )}

      {match && (
        <>
          <Card>
            <div className="card__body stack" style={{ gap: 16 }}>
              <div className="row row--between row--wrap" style={{ alignItems: 'flex-start' }}>
                <div className="stack" style={{ gap: 6 }}>
                  <div className="row row--wrap">
                    <h2 className="mono" style={{ fontSize: 20 }}>{match.trackingNumber}</h2>
                    <StatusBadge status={match.status} />
                    {live.running && <span className="badge badge--sim">Live simulation on</span>}
                  </div>
                  <span className="muted">{match.customer} · {carriersById.get(match.carrierId)?.name} · Updated {formatRelative(match.updatedAt, now)}</span>
                </div>
                <div className="stack" style={{ gap: 6, alignItems: 'flex-end' }}>
                  <span className={`eta eta--${eta.tone}`}>
                    <Clock size={14} aria-hidden="true" /> {eta.text}
                  </span>
                  <span className="subtle" style={{ fontSize: 12 }}>Estimated delivery {formatDateTime(match.estimatedDelivery)}</span>
                </div>
              </div>
              <RouteProgress shipment={match} />
              <div className="row row--wrap">
                <Link to={`/shipments/${match.id}`} className="btn btn--sm">
                  <ExternalLink size={14} aria-hidden="true" /> Open shipment
                </Link>
                {match.status !== S.RETURNED && (
                  <Button size="sm" icon={RefreshCcw} onClick={() => setStatusOpen(true)}>Record status update</Button>
                )}
              </div>
            </div>
          </Card>

          {openExceptions.length > 0 && (
            <Card>
              <CardHeader title={<><AlertTriangle size={15} className="text-warning" aria-hidden="true" /> Exception indicators</>} subtitle={`${openExceptions.length} open`} />
              <ul className="list-plain">
                {openExceptions.map((x) => (
                  <li key={x.id}>
                    <Link to={`/exceptions?selected=${x.id}`} className="list-row">
                      <SeverityTag severity={x.severity} />
                      <div className="list-row__main">
                        <div className="list-row__title">{x.category}</div>
                        <div className="list-row__sub">{x.id} · raised {formatRelative(x.createdAt, now)}</div>
                      </div>
                      <StatusBadge status={x.status} />
                      <ArrowRight size={14} className="subtle" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <div className="grid grid--main-side">
            <Card>
              <CardHeader title="Tracking events" subtitle="Updates automatically when events are recorded" />
              <div style={{ padding: '8px 16px 0' }}>
                <Tabs
                  label="Tracking views"
                  value={tab}
                  onChange={setTab}
                  tabs={[
                    { value: 'timeline', label: 'Timeline', count: match.events.length },
                    { value: 'history', label: 'Status changes', count: match.events.filter((e) => e.type === 'status').length },
                  ]}
                />
              </div>
              {tab === 'timeline' ? (
                <div className="card__body">
                  <TrackingTimeline events={match.events} />
                </div>
              ) : (
                <div className="card__body--flush">
                  <StatusHistory events={match.events} />
                </div>
              )}
            </Card>
            <div className="stack" style={{ gap: 16 }}>
              <CarrierInfo carrier={carriersById.get(match.carrierId)} />
              <Card>
                <CardHeader title="Shipment" />
                <div className="card__body">
                  <dl className="dl">
                    <dt>Origin</dt>
                    <dd>{match.origin.city}, {match.origin.region}, {match.origin.country}</dd>
                    <dt>Destination</dt>
                    <dd>{match.destination.city}, {match.destination.region}, {match.destination.country}</dd>
                    <dt>Priority</dt>
                    <dd>{match.priority}</dd>
                    <dt>Pieces</dt>
                    <dd>{match.pieces} · {match.weightKg} kg</dd>
                    <dt>Created</dt>
                    <dd>{formatDateTime(match.createdAt)}</dd>
                  </dl>
                </div>
              </Card>
            </div>
          </div>
          {statusOpen && <StatusChangeDialog open shipments={[match]} onClose={() => setStatusOpen(false)} />}
        </>
      )}
    </div>
  );
}
