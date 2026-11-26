import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Gauge, Package, Radio, Timer, Truck } from 'lucide-react';
import { PageHeader } from '../shared/PageHeader';
import { useRangeParam } from '../shared/useRangeParam';
import { StatusBreakdown } from '../shared/StatusBreakdown';
import { CarrierPerformanceTable } from '../shared/CarrierPerformanceTable';
import { METRIC_INFO } from '../shared/metricDefinitions';
import { ActivityItem, entityHref } from '../activity/ActivityItem';
import { DateRangeControl } from '../../components/ui/Controls';
import { KpiCard } from '../../components/ui/KpiCard';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { SeverityTag, StatusBadge } from '../../components/ui/Badge';
import { ChartCard } from '../../components/charts/ChartCard';
import { StackedBarChart, TrendChart } from '../../components/charts/Charts';
import { useChartTheme } from '../../components/charts/chartTheme';
import { useActivity, useCarriers, useExceptions, usePreferences, useShipments, useUI } from '../../context/hooks';
import { carrierPerformance, computeKpis, filterByRange, performanceSeries, statusDistribution, volumeSeries } from '../../services/analytics';
import { formatDelta, formatNumber, formatPercent } from '../../utils/format';
import { formatRelative } from '../../utils/dates';
import { EXCEPTION_STATUS, SEVERITY_RANK } from '../../data/constants';
import { useNow } from '../../hooks/useNow';

export default function DashboardPage() {
  const prefs = usePreferences();
  const { live } = useUI();
  const now = useNow();
  const { value, resolved, previous, setRange } = useRangeParam(prefs.dashboard.defaultRange, now);
  const { shipments, byId: shipmentsById } = useShipments();
  const { exceptions, byId: exceptionsById } = useExceptions();
  const { carriers, byId: carriersById } = useCarriers();
  const activity = useActivity();
  const t = useChartTheme();
  const widgets = prefs.dashboard.widgets;

  // Every number below is derived from state — nothing is stored or hardcoded.
  const cohort = useMemo(() => filterByRange(shipments, resolved), [shipments, resolved]);
  const kpis = useMemo(() => computeKpis(cohort, now), [cohort, now]);
  const prevKpis = useMemo(() => (previous ? computeKpis(filterByRange(shipments, previous), now) : null), [shipments, previous, now]);
  const volume = useMemo(() => volumeSeries(shipments, resolved), [shipments, resolved]);
  const performance = useMemo(() => performanceSeries(shipments, resolved), [shipments, resolved]);
  const statuses = useMemo(() => statusDistribution(cohort), [cohort]);
  const carrierRows = useMemo(
    () => carrierPerformance(cohort, carriers, exceptions).filter((r) => r.total > 0).sort((a, b) => b.total - a.total).slice(0, 6),
    [cohort, carriers, exceptions],
  );
  const critical = useMemo(
    () =>
      exceptions
        .filter((x) => x.status !== EXCEPTION_STATUS.RESOLVED && SEVERITY_RANK[x.severity] >= 2)
        .sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || (a.createdAt < b.createdAt ? 1 : -1))
        .slice(0, 6),
    [exceptions],
  );
  const recent = activity.slice(0, 8);
  const d = (key, opts) => (prevKpis ? formatDelta(kpis[key], prevKpis[key], opts) : null);
  const totalSeries = volume.data.reduce((s, r) => s + r.created + r.delivered, 0);
  const totalDeliveries = performance.data.reduce((s, r) => s + r.onTime + r.late, 0);

  return (
    <div className="page">
      <PageHeader
        title="Command Center"
        documentTitle="Overview"
        description={`Network snapshot · ${resolved.label}${previous ? ' · compared with the previous period' : ''}`}
        actions={<DateRangeControl value={value} onChange={setRange} />}
      />

      {live.running && (
        <div className="callout callout--sim" role="status">
          <Radio size={16} aria-hidden="true" />
          <span>
            <strong>Simulated live mode is running.</strong> Shipment updates marked “Simulated” are generated locally and are not real carrier data.
          </span>
        </div>
      )}

      <div className="grid grid--kpi">
        <KpiCard label="Total shipments" value={formatNumber(kpis.total)} icon={Package} tone="primary" delta={d('total')} info={METRIC_INFO.total} meta="All time" />
        <KpiCard label="In transit" value={formatNumber(kpis.inTransit)} icon={Truck} tone="primary" delta={d('inTransit')} goodWhen="neutral" info={METRIC_INFO.inTransit} meta={`${formatNumber(kpis.active)} active`} />
        <KpiCard label="Delivered" value={formatNumber(kpis.delivered)} icon={CheckCircle2} tone="success" delta={d('delivered')} info={METRIC_INFO.delivered} meta="All time" />
        <KpiCard label="Delayed" value={formatNumber(kpis.delayed)} icon={Clock} tone="warning" delta={d('delayed')} goodWhen="down" info={METRIC_INFO.delayed} meta={`${formatNumber(kpis.overdue)} past ETA`} />
        <KpiCard label="Delivery success" value={formatPercent(kpis.successRate)} icon={Gauge} tone="success" delta={d('successRate', { ratio: true })} info={METRIC_INFO.successRate} meta="All time" />
        <KpiCard label="On-time delivery" value={formatPercent(kpis.onTimeRate)} icon={Timer} tone="primary" delta={d('onTimeRate', { ratio: true })} info={METRIC_INFO.onTimeRate} meta="All time" />
      </div>

      {(widgets.volume || widgets.status) && (
        <div className="grid grid--main-side">
          {widgets.volume && (
            <ChartCard
              title="Shipment volume"
              subtitle={`${volume.granularity === 'day' ? 'Daily' : 'Weekly'} · created vs delivered`}
              info={METRIC_INFO.volume}
              isEmpty={totalSeries === 0}
              legend={[
                { label: 'Created', color: t.series[0] },
                { label: 'Delivered', color: t.series[2] },
              ]}
              table={{
                columns: [
                  { key: 'label', label: volume.granularity === 'day' ? 'Day' : 'Week' },
                  { key: 'created', label: 'Created', numeric: true },
                  { key: 'delivered', label: 'Delivered', numeric: true },
                ],
                rows: volume.data,
              }}
            >
              <TrendChart
                data={volume.data}
                series={[
                  { key: 'created', label: 'Created', color: t.series[0] },
                  { key: 'delivered', label: 'Delivered', color: t.series[2] },
                ]}
              />
            </ChartCard>
          )}
          {widgets.status && (
            <ChartCard title="Status distribution" subtitle={`${formatNumber(kpis.total)} shipments in range`} info={METRIC_INFO.status} isEmpty={!statuses.length}>
              <StatusBreakdown data={statuses} />
            </ChartCard>
          )}
        </div>
      )}

      {(widgets.performance || widgets.carriers) && (
        <div className="grid grid--2">
          {widgets.performance && (
            <ChartCard
              title="Delivery performance"
              subtitle={`On-time vs late deliveries · ${formatNumber(totalDeliveries)} delivered`}
              info={METRIC_INFO.performance}
              isEmpty={totalDeliveries === 0}
              emptyText="No deliveries were completed in the selected range."
              legend={[
                { label: 'On time', color: t.good },
                { label: 'Late', color: t.warning },
              ]}
              table={{
                columns: [
                  { key: 'label', label: performance.granularity === 'day' ? 'Day' : 'Week' },
                  { key: 'onTime', label: 'On time', numeric: true },
                  { key: 'late', label: 'Late', numeric: true },
                  { key: 'onTimeRate', label: 'On-time %', numeric: true, format: (v) => formatPercent(v, 0) },
                ],
                rows: performance.data,
              }}
            >
              <StackedBarChart
                data={performance.data}
                series={[
                  { key: 'onTime', label: 'On time', color: t.good },
                  { key: 'late', label: 'Late', color: t.warning },
                ]}
              />
            </ChartCard>
          )}
          {widgets.carriers && (
            <Card>
              <CardHeader
                title="Carrier performance"
                subtitle="Top carriers by volume in range"
                actions={
                  <Link to="/carriers" className="btn btn--ghost btn--sm">
                    All carriers <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                }
              />
              <div className="card__body--flush">
                {carrierRows.length ? <CarrierPerformanceTable rows={carrierRows} /> : <EmptyState compact icon={Truck} title="No carrier activity" description="No shipments were created in this range." />}
              </div>
            </Card>
          )}
        </div>
      )}

      {(widgets.exceptions || widgets.activity) && (
        <div className="grid grid--2">
          {widgets.exceptions && (
            <Card>
              <CardHeader
                title={
                  <>
                    <AlertTriangle size={15} className="text-danger" aria-hidden="true" /> Critical exceptions
                  </>
                }
                subtitle="Open exceptions with High or Critical severity"
                actions={
                  <Link to="/exceptions?severity=Critical,High" className="btn btn--ghost btn--sm">
                    Exception center <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                }
              />
              <div className="card__body--flush">
                {critical.length === 0 ? (
                  <EmptyState compact icon={CheckCircle2} title="No critical exceptions" description="Every high-severity exception has been resolved." />
                ) : (
                  <ul className="list-plain">
                    {critical.map((x) => {
                      const s = shipmentsById.get(x.shipmentId);
                      return (
                        <li key={x.id}>
                          <Link to={`/exceptions?selected=${x.id}`} className="list-row">
                            <SeverityTag severity={x.severity} />
                            <div className="list-row__main">
                              <div className="list-row__title">{x.category}</div>
                              <div className="list-row__sub">
                                <span className="mono">{s?.trackingNumber}</span> · {s?.customer} · {formatRelative(x.createdAt, now)}
                              </div>
                            </div>
                            {s && <StatusBadge status={s.status} />}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </Card>
          )}
          {widgets.activity && (
            <Card>
              <CardHeader
                title="Recent activity"
                subtitle="Latest operational events"
                actions={
                  <Link to="/activity" className="btn btn--ghost btn--sm">
                    Activity log <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                }
              />
              <div className="card__body">
                {recent.length === 0 ? (
                  <EmptyState compact title="No activity yet" />
                ) : (
                  <ul className="activity-list">
                    {recent.map((a) => (
                      <ActivityItem key={a.id} item={a} compact href={entityHref(a, { shipmentsById, exceptionsById, carriersById })} />
                    ))}
                  </ul>
                )}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
