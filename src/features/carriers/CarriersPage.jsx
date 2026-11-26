import { useCallback, useMemo } from 'react';
import { GitCompare, MapPin, SearchX, Truck, X } from 'lucide-react';
import { PageHeader } from '../shared/PageHeader';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { MultiSelect, SearchInput } from '../../components/ui/Controls';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/Badge';
import { useCarriers, useExceptions, useShipments } from '../../context/hooks';
import { useUrlState } from '../../hooks/useUrlState';
import { carrierPerformance } from '../../services/analytics';
import { CARRIER_MODES, CARRIER_STATUSES } from '../../data/constants';
import { formatDays, formatNumber, formatPercent } from '../../utils/format';
import { useChartTheme } from '../../components/charts/chartTheme';
import { CarrierDrawer } from './CarrierDrawer';

const URL_SCHEMA = {
  q: { default: '' },
  status: { default: [], type: 'list' },
  mode: { default: [], type: 'list' },
  compare: { default: [], type: 'list' },
  carrier: { default: '' },
};
const MAX_COMPARE = 3;

const tone = (r) => (r === null ? '' : r >= 0.9 ? 'success' : r >= 0.8 ? 'warning' : 'danger');

export default function CarriersPage() {
  const { carriers, byId } = useCarriers();
  const { shipments } = useShipments();
  const { exceptions } = useExceptions();
  const t = useChartTheme();
  const [f, setF] = useUrlState(URL_SCHEMA);

  // All-time performance for each carrier, derived from shipments.
  const metrics = useMemo(() => carrierPerformance(shipments, carriers, exceptions), [shipments, carriers, exceptions]);
  const metricsById = useMemo(() => new Map(metrics.map((m) => [m.carrierId, m])), [metrics]);

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return carriers.filter((c) => {
      if (q && !`${c.name} ${c.code} ${c.hq} ${c.regions.join(' ')}`.toLowerCase().includes(q)) return false;
      if (f.status.length && !f.status.includes(c.status)) return false;
      if (f.mode.length && !f.mode.includes(c.mode)) return false;
      return true;
    });
  }, [carriers, f.q, f.status, f.mode]);

  const allocation = useMemo(() => [...metrics].filter((m) => m.active > 0).sort((a, b) => b.active - a.active), [metrics]);
  const maxActive = Math.max(1, ...allocation.map((a) => a.active));
  const totalActive = allocation.reduce((s, a) => s + a.active, 0);

  const toggleCompare = useCallback(
    (id) => {
      const next = f.compare.includes(id) ? f.compare.filter((c) => c !== id) : [...f.compare, id].slice(-MAX_COMPARE);
      setF({ compare: next });
    },
    [f.compare, setF],
  );

  const compared = f.compare.map((id) => metricsById.get(id)).filter(Boolean);
  const selected = f.carrier ? byId.get(f.carrier) : null;
  const selectedShipments = useMemo(() => (selected ? shipments.filter((s) => s.carrierId === selected.id) : []), [selected, shipments]);

  return (
    <div className="page">
      <PageHeader title="Carriers" description={`${carriers.length} carrier partners · ${formatNumber(totalActive)} active shipments allocated`} />

      <div className="grid grid--main-side">
        <Card>
          <CardHeader title="Shipment allocation" subtitle="Share of active shipments by carrier" />
          <div className="card__body">
            {allocation.length ? (
              <ul className="bar-list">
                {allocation.map((a) => (
                  <li key={a.carrierId} className="bar-list__row">
                    <button type="button" className="link-button cell-link" style={{ textAlign: 'left', fontWeight: 400 }} onClick={() => setF({ carrier: a.carrierId })}>
                      {a.name}
                    </button>
                    <span className="bar-list__track">
                      <span className="bar-list__fill" style={{ display: 'block', width: `${(a.active / maxActive) * 100}%`, '--fill': a.status === 'Suspended' ? t.critical : a.status === 'Probation' ? t.warning : t.series[0] }} />
                    </span>
                    <span className="bar-list__value">{a.active} <span className="subtle">{formatPercent(a.allocationShare, 0)}</span></span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState compact title="No active shipments" />
            )}
            <p className="subtle" style={{ fontSize: 12, marginTop: 12 }}>Bars for carriers on probation use amber and suspended carriers red; labels state the status in the directory below.</p>
          </div>
        </Card>
        <Card>
          <CardHeader title="Network health" subtitle="Carrier status overview" />
          <div className="card__body stack">
            {CARRIER_STATUSES.map((s) => {
              const list = carriers.filter((c) => c.status === s);
              return (
                <div key={s} className="row row--between">
                  <StatusBadge status={s} />
                  <span className="muted" style={{ textAlign: 'right' }}>
                    <strong className="tabular" style={{ color: 'var(--text)' }}>{list.length}</strong>{' '}
                    {list.length && s !== 'Active' ? `· ${list.map((c) => c.name).join(', ')}` : 'carriers'}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {compared.length >= 2 && (
        <Card>
          <CardHeader
            title={<><GitCompare size={15} aria-hidden="true" /> Carrier comparison</>}
            subtitle="All-time metrics side by side"
            actions={<Button size="sm" variant="ghost" icon={X} onClick={() => setF({ compare: [] })}>Clear</Button>}
          />
          <div className="card__body--flush table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Metric</th>
                  {compared.map((c) => <th key={c.carrierId} scope="col" className="num">{c.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {[
                  ['Status', (c) => <StatusBadge status={c.status} />],
                  ['Mode', (c) => c.mode],
                  ['Shipments', (c) => formatNumber(c.total), (c) => c.total, 'high'],
                  ['Active', (c) => formatNumber(c.active)],
                  ['On-time rate', (c) => formatPercent(c.onTimeRate), (c) => c.onTimeRate, 'high'],
                  ['Success rate', (c) => formatPercent(c.successRate), (c) => c.successRate, 'high'],
                  ['Avg transit', (c) => formatDays(c.avgDeliveryDays), (c) => c.avgDeliveryDays, 'low'],
                  ['SLA (days)', (c) => c.slaDays],
                  ['Open exceptions', (c) => c.exceptionsOpen, (c) => c.exceptionsOpen, 'low'],
                ].map(([label, render, value, better]) => {
                  const vals = value ? compared.map(value).filter((v) => v !== null) : [];
                  const best = vals.length ? (better === 'high' ? Math.max(...vals) : Math.min(...vals)) : null;
                  return (
                    <tr key={label}>
                      <th scope="row" style={{ position: 'static', fontWeight: 500 }}>{label}</th>
                      {compared.map((c) => (
                        <td key={c.carrierId} className="num" data-best={value && value(c) === best && vals.length > 1 ? 'true' : undefined}>
                          {render(c)}
                          {value && value(c) === best && vals.length > 1 && <span className="sr-only"> (best)</span>}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card>
        <div className="table-toolbar">
          <div className="toolbar">
            <div data-page-search>
              <SearchInput value={f.q} onChange={(q) => setF({ q })} placeholder="Name, code, HQ, region…" label="Search carriers" />
            </div>
            <MultiSelect label="Status" options={CARRIER_STATUSES} value={f.status} onChange={(status) => setF({ status })} />
            <MultiSelect label="Mode" icon={Truck} options={CARRIER_MODES} value={f.mode} onChange={(mode) => setF({ mode })} />
            <div className="toolbar__grow" />
            <span className="subtle" style={{ fontSize: 12 }}>
              {f.compare.length ? `${f.compare.length}/${MAX_COMPARE} selected for comparison` : 'Tick up to 3 carriers to compare'}
            </span>
          </div>
        </div>
        {filtered.length === 0 ? (
          <EmptyState icon={SearchX} title="No carriers match" description="Try another search term or filter." />
        ) : (
          <div className="carrier-grid">
            {filtered.map((c) => {
              const m = metricsById.get(c.id);
              const comparing = f.compare.includes(c.id);
              return (
                <article key={c.id} className="carrier-card" data-selected={comparing || undefined}>
                  <div className="row row--between" style={{ alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0 }}>
                      <button type="button" className="link-button carrier-card__name" onClick={() => setF({ carrier: c.id })}>
                        {c.name}
                      </button>
                      <div className="subtle" style={{ fontSize: 12 }}>{c.code} · {c.mode} · SLA {c.slaDays}d</div>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="subtle row" style={{ gap: 4, fontSize: 12 }}>
                    <MapPin size={12} aria-hidden="true" /> {c.hq} · {c.regions.join(', ')}
                  </div>
                  <div className="carrier-card__stats">
                    <div><span>Shipments</span><strong className="tabular">{formatNumber(m.total)}</strong></div>
                    <div><span>Active</span><strong className="tabular">{formatNumber(m.active)}</strong></div>
                    <div><span>Avg transit</span><strong className="tabular">{formatDays(m.avgDeliveryDays)}</strong></div>
                  </div>
                  <div className="stack" style={{ gap: 6 }}>
                    <RateRow label="On-time" value={m.onTimeRate} />
                    <RateRow label="Success" value={m.successRate} />
                  </div>
                  <div className="row row--between" style={{ marginTop: 'auto' }}>
                    <label className="check-row" style={{ fontSize: 12 }}>
                      <input type="checkbox" className="checkbox" checked={comparing} onChange={() => toggleCompare(c.id)} />
                      Compare
                    </label>
                    <Button size="sm" variant="ghost" onClick={() => setF({ carrier: c.id })}>Details</Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Card>

      {selected && <CarrierDrawer key={selected.id} carrier={selected} metrics={metricsById.get(selected.id)} shipments={selectedShipments} onClose={() => setF({ carrier: '' })} />}
    </div>
  );
}

function RateRow({ label, value }) {
  return (
    <div className="row" style={{ gap: 8, fontSize: 12 }}>
      <span className="subtle" style={{ width: 54 }}>{label}</span>
      <div className="progress" style={{ flex: 1 }} aria-hidden="true">
        <div className={`progress__bar progress__bar--${tone(value)}`} style={{ width: `${(value ?? 0) * 100}%` }} />
      </div>
      <span className="tabular" style={{ width: 40, textAlign: 'right' }}>{formatPercent(value, 0)}</span>
    </div>
  );
}
