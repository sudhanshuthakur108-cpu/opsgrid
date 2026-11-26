import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Gauge, Package, Timer, Truck } from 'lucide-react';
import { PageHeader } from '../shared/PageHeader';
import { useRangeParam } from '../shared/useRangeParam';
import { StatusBreakdown } from '../shared/StatusBreakdown';
import { CarrierPerformanceTable } from '../shared/CarrierPerformanceTable';
import { METRIC_INFO } from '../shared/metricDefinitions';
import { DateRangeControl, SegmentedControl } from '../../components/ui/Controls';
import { KpiCard } from '../../components/ui/KpiCard';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Switch } from '../../components/ui/FormField';
import { ChartCard } from '../../components/charts/ChartCard';
import { HBarChart, StackedBarChart, TrendChart } from '../../components/charts/Charts';
import { useChartTheme } from '../../components/charts/chartTheme';
import { useCarriers, useExceptions, useOpsDispatch, useShipments } from '../../context/hooks';
import {
  carrierPerformance,
  comparePeriods,
  delayDistribution,
  durationByPriority,
  filterByRange,
  performanceSeries,
  statusDistribution,
  volumeComparison,
  volumeSeries,
} from '../../services/analytics';
import { formatDays, formatDelta, formatNumber, formatPercent } from '../../utils/format';
import { useNow } from '../../hooks/useNow';
import { buildAnalyticsReport } from './analyticsReport';
import { downloadFile, timestampedName } from '../../services/download';
import { logActivity } from '../../reducers/actions';
import { ACTIVITY_TYPE } from '../../data/constants';
import { useToast } from '../../components/ui/Toast';

const CARRIER_METRICS = [
  { value: 'onTimeRate', label: 'On-time %', format: (v) => formatPercent(v, 0), domain: [0, 1] },
  { value: 'successRate', label: 'Success %', format: (v) => formatPercent(v, 0), domain: [0, 1] },
  { value: 'avgDeliveryDays', label: 'Avg transit', format: (v) => formatDays(v) },
  { value: 'total', label: 'Volume', format: (v) => formatNumber(v) },
];

export default function AnalyticsPage() {
  const now = useNow();
  const { value, resolved, previous, setRange } = useRangeParam('30d', now);
  const { shipments } = useShipments();
  const { carriers } = useCarriers();
  const { exceptions } = useExceptions();
  const dispatch = useOpsDispatch();
  const toast = useToast();
  const t = useChartTheme();
  const [compare, setCompare] = useState(true);
  const [carrierMetric, setCarrierMetric] = useState('onTimeRate');
  const comparing = compare && Boolean(previous);

  const cohort = useMemo(() => filterByRange(shipments, resolved), [shipments, resolved]);
  const { current, previous: prev } = useMemo(() => comparePeriods(shipments, resolved, previous, now), [shipments, resolved, previous, now]);
  const volume = useMemo(() => volumeSeries(shipments, resolved), [shipments, resolved]);
  const overlay = useMemo(() => (comparing ? volumeComparison(shipments, resolved, previous) : []), [shipments, resolved, previous, comparing]);
  const performance = useMemo(() => performanceSeries(shipments, resolved), [shipments, resolved]);
  const statuses = useMemo(() => statusDistribution(cohort), [cohort]);
  const carrierRows = useMemo(() => carrierPerformance(cohort, carriers, exceptions), [cohort, carriers, exceptions]);
  const delay = useMemo(() => delayDistribution(cohort, now), [cohort, now]);
  const durations = useMemo(() => durationByPriority(cohort), [cohort]);

  const metric = CARRIER_METRICS.find((m) => m.value === carrierMetric);
  const carrierChart = useMemo(
    () =>
      carrierRows
        .filter((r) => r.total > 0 && r[carrierMetric] !== null)
        .sort((a, b) => (carrierMetric === 'avgDeliveryDays' ? a[carrierMetric] - b[carrierMetric] : b[carrierMetric] - a[carrierMetric]))
        .map((r) => ({ label: r.name, value: r[carrierMetric] })),
    [carrierRows, carrierMetric],
  );

  const dl = (key, opts) => (comparing && prev ? formatDelta(current[key], prev[key], opts) : null);
  const deliveredInRange = performance.data.reduce((s, r) => s + r.onTime + r.late, 0);
  const delayTotal = delay.reduce((s, r) => s + r.delivered + r.overdue, 0);

  const exportReport = () => {
    const csv = buildAnalyticsReport({ resolved, previous: comparing ? previous : null, current, prev: comparing ? prev : null, carriers: carrierRows, volume, delay, durations });
    downloadFile(csv, timestampedName('opsgrid-analytics-report'));
    dispatch(logActivity({ type: ACTIVITY_TYPE.DATA_EXPORTED, entityType: 'system', description: `Exported analytics report (${resolved.label})` }));
    toast.success('Report exported', resolved.label);
  };

  return (
    <div className="page">
      <PageHeader
        title="Analytics"
        description={`Performance analysis · ${resolved.label} · cohort of ${formatNumber(current.total)} shipments created in range`}
        actions={
          <>
            <DateRangeControl value={value} onChange={setRange} />
            <Button icon={Download} onClick={exportReport}>Export report</Button>
          </>
        }
      />

      <Card>
        <div className="card__body row row--between row--wrap" style={{ gap: 16 }}>
          <div style={{ minWidth: 260 }}>
            <Switch label="Compare with previous period" description={previous ? `${previous.days} days immediately before the selected range` : 'Not available for “All time”'} checked={comparing} onChange={setCompare} />
          </div>
          <span className="subtle" style={{ fontSize: 12, maxWidth: 520 }}>
            All figures are computed live from shipment records. Rates show “—” when there is nothing to measure rather than a misleading 0%.
          </span>
        </div>
      </Card>

      <div className="grid grid--kpi">
        <KpiCard label="Shipments" value={formatNumber(current.total)} icon={Package} tone="primary" delta={dl('total')} meta={`${formatNumber(current.active)} still active`} info={METRIC_INFO.total} />
        <KpiCard label="Delivered" value={formatNumber(current.delivered)} icon={CheckCircle2} tone="success" delta={dl('delivered')} meta={`${formatNumber(current.lateDelivered)} late`} info={METRIC_INFO.delivered} />
        <KpiCard label="On-time rate" value={formatPercent(current.onTimeRate)} icon={Timer} tone="primary" delta={dl('onTimeRate', { ratio: true })} info={METRIC_INFO.onTimeRate} meta={`${formatNumber(current.onTimeDelivered)} on time`} />
        <KpiCard label="Success rate" value={formatPercent(current.successRate)} icon={Gauge} tone="success" delta={dl('successRate', { ratio: true })} info={METRIC_INFO.successRate} meta={`${formatNumber(current.returned)} returned`} />
        <KpiCard label="Avg delivery time" value={formatDays(current.avgDeliveryDays)} icon={Truck} tone="neutral" delta={dl('avgDeliveryDays')} goodWhen="down" info={METRIC_INFO.avgDuration} meta="Creation → delivery" />
        <KpiCard label="Overdue now" value={formatNumber(current.overdue)} icon={AlertCircle} tone="danger" delta={dl('overdue')} goodWhen="down" info="Active cohort shipments whose estimated delivery has passed." meta="Active, past ETA" />
      </div>

      <div className="grid grid--2">
        {comparing ? (
          <ChartCard
            title="Shipment volume trend"
            subtitle="Shipments created per day · current vs previous period"
            info="Daily created shipments, aligned by day number so the two periods overlay."
            isEmpty={!overlay.some((r) => r.current || r.previous)}
            legend={[
              { label: 'Current period', color: t.series[0] },
              { label: 'Previous period', color: t.previous, dashed: true },
            ]}
            table={{ columns: [{ key: 'day', label: 'Day' }, { key: 'current', label: 'Current', numeric: true }, { key: 'previous', label: 'Previous', numeric: true }], rows: overlay }}
          >
            <TrendChart
              type="line"
              data={overlay.map((r) => ({ ...r, label: `Day ${r.day}` }))}
              series={[
                { key: 'current', label: 'Current period', color: t.series[0] },
                { key: 'previous', label: 'Previous period', color: t.previous, dashed: true },
              ]}
            />
          </ChartCard>
        ) : (
          <ChartCard
            title="Shipment volume trend"
            subtitle={`${volume.granularity === 'day' ? 'Daily' : 'Weekly'} created vs delivered`}
            info={METRIC_INFO.volume}
            isEmpty={!volume.data.some((r) => r.created || r.delivered)}
            legend={[
              { label: 'Created', color: t.series[0] },
              { label: 'Delivered', color: t.series[2] },
            ]}
            table={{ columns: [{ key: 'label', label: 'Period' }, { key: 'created', label: 'Created', numeric: true }, { key: 'delivered', label: 'Delivered', numeric: true }], rows: volume.data }}
          >
            <TrendChart data={volume.data} series={[{ key: 'created', label: 'Created', color: t.series[0] }, { key: 'delivered', label: 'Delivered', color: t.series[2] }]} />
          </ChartCard>
        )}

        <ChartCard
          title="On-time delivery %"
          subtitle={`${performance.granularity === 'day' ? 'Daily' : 'Weekly'} · ${formatNumber(deliveredInRange)} deliveries`}
          info="Share of deliveries completed on or before their estimated delivery, per bucket (by delivery date). Buckets without deliveries are left empty."
          isEmpty={deliveredInRange === 0}
          table={{
            columns: [
              { key: 'label', label: 'Period' },
              { key: 'onTime', label: 'On time', numeric: true },
              { key: 'late', label: 'Late', numeric: true },
              { key: 'onTimeRate', label: 'On-time %', numeric: true, format: (v) => formatPercent(v, 0) },
            ],
            rows: performance.data,
          }}
        >
          <TrendChart
            type="line"
            data={performance.data}
            series={[{ key: 'onTimeRate', label: 'On-time %', color: t.series[0] }]}
            yDomain={[0, 1]}
            yFormatter={(v) => `${Math.round(v * 100)}%`}
            valueFormatter={(v) => formatPercent(v, 0)}
          />
        </ChartCard>
      </div>

      <div className="grid grid--2">
        <ChartCard
          title="Carrier comparison"
          subtitle={`${metric.label} by carrier · ${carrierMetric === 'avgDeliveryDays' ? 'fastest first' : 'best first'}`}
          info={METRIC_INFO.carriers}
          isEmpty={!carrierChart.length}
          actions={<SegmentedControl label="Carrier metric" value={carrierMetric} onChange={setCarrierMetric} options={CARRIER_METRICS.map((m) => ({ value: m.value, label: m.label }))} />}
          table={{ columns: [{ key: 'label', label: 'Carrier' }, { key: 'value', label: metric.label, numeric: true, format: metric.format }], rows: carrierChart }}
        >
          <HBarChart data={carrierChart} valueFormatter={metric.format} domain={metric.domain} name={metric.label} />
        </ChartCard>

        <ChartCard
          title="Delay distribution"
          subtitle="How late shipments are"
          info={METRIC_INFO.delay}
          isEmpty={delayTotal === 0}
          legend={[
            { label: 'Delivered', color: t.series[0] },
            { label: 'Active · overdue', color: t.series[1] },
          ]}
          table={{ columns: [{ key: 'label', label: 'Lateness' }, { key: 'delivered', label: 'Delivered', numeric: true }, { key: 'overdue', label: 'Active overdue', numeric: true }], rows: delay }}
        >
          <StackedBarChart
            data={delay}
            series={[
              { key: 'delivered', label: 'Delivered', color: t.series[0] },
              { key: 'overdue', label: 'Active · overdue', color: t.series[1] },
            ]}
          />
        </ChartCard>
      </div>

      <div className="grid grid--2">
        <ChartCard title="Status distribution" subtitle={`${formatNumber(current.total)} shipments in cohort`} info={METRIC_INFO.status} isEmpty={!statuses.length}>
          <StatusBreakdown data={statuses} />
        </ChartCard>
        <ChartCard
          title="Average delivery duration"
          subtitle="By shipment priority · creation to delivery"
          info={METRIC_INFO.avgDuration}
          isEmpty={!durations.some((d) => d.count)}
          table={{ columns: [{ key: 'priority', label: 'Priority' }, { key: 'count', label: 'Delivered', numeric: true }, { key: 'avgDays', label: 'Avg days', numeric: true, format: (v) => formatDays(v) }], rows: durations }}
        >
          <HBarChart data={durations.filter((d) => d.avgDays !== null).map((d) => ({ label: `${d.priority} (${d.count})`, value: d.avgDays }))} valueFormatter={(v) => formatDays(v)} name="Avg days" labelWidth={110} />
        </ChartCard>
      </div>

      <Card>
        <CardHeader title="Carrier scorecard" subtitle="All carriers · cohort for the selected range" />
        <div className="card__body--flush">
          <CarrierPerformanceTable rows={[...carrierRows].sort((a, b) => b.total - a.total)} showStatus />
        </div>
      </Card>
    </div>
  );
}
