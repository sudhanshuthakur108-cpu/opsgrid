import { useCallback, useMemo } from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Clock, Layers, SearchX, Siren, UserX, X } from 'lucide-react';
import { PageHeader } from '../shared/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { KpiCard } from '../../components/ui/KpiCard';
import { DataTable, nextSort, parseSort, serializeSort, sortRows } from '../../components/ui/DataTable';
import { MultiSelect, Pagination, SearchInput, Tabs } from '../../components/ui/Controls';
import { EmptyState } from '../../components/ui/EmptyState';
import { SeverityTag, StatusBadge } from '../../components/ui/Badge';
import { useExceptions, useShipments } from '../../context/hooks';
import { useUrlState } from '../../hooks/useUrlState';
import { useNow } from '../../hooks/useNow';
import { EXCEPTION_CATEGORIES, EXCEPTION_STATUS, OPS_OWNERS, SEVERITIES, SEVERITY_RANK, ownerName } from '../../data/constants';
import { exceptionSummary } from '../../services/analytics';
import { formatDate, formatRelative, toTime } from '../../utils/dates';
import { formatDays, formatNumber } from '../../utils/format';
import { ExceptionDrawer } from './ExceptionDrawer';

const URL_SCHEMA = {
  view: { default: 'open' },
  q: { default: '' },
  category: { default: [], type: 'list' },
  severity: { default: [], type: 'list' },
  owner: { default: [], type: 'list' },
  sort: { default: 'severity:desc,createdAt:desc' },
  page: { default: 1, type: 'number' },
  selected: { default: '' },
};
const PAGE_SIZE = 20;
const STATUS_RANK = { Open: 0, Investigating: 1, Resolved: 2 };

export default function ExceptionsPage() {
  const { exceptions, byId } = useExceptions();
  const { byId: shipmentsById } = useShipments();
  const now = useNow();
  const [f, setF] = useUrlState(URL_SCHEMA);
  const sort = useMemo(() => parseSort(f.sort), [f.sort]);
  const summary = useMemo(() => exceptionSummary(exceptions), [exceptions]);

  const avgResolutionDays = useMemo(() => {
    const done = exceptions.filter((x) => x.resolvedAt);
    if (!done.length) return null;
    return done.reduce((s, x) => s + (toTime(x.resolvedAt) - toTime(x.createdAt)), 0) / done.length / 86400000;
  }, [exceptions]);

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return exceptions.filter((x) => {
      if (f.view === 'open' && x.status === EXCEPTION_STATUS.RESOLVED) return false;
      if (f.view === 'resolved' && x.status !== EXCEPTION_STATUS.RESOLVED) return false;
      if (f.category.length && !f.category.includes(x.category)) return false;
      if (f.severity.length && !f.severity.includes(x.severity)) return false;
      if (f.owner.length && !f.owner.includes(x.ownerId ?? 'none')) return false;
      if (q) {
        const s = shipmentsById.get(x.shipmentId);
        const hay = `${x.id} ${x.category} ${x.description} ${s?.trackingNumber ?? ''} ${s?.customer ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exceptions, f, shipmentsById]);

  const accessors = useMemo(
    () => ({
      id: (x) => x.id,
      category: (x) => x.category,
      severity: (x) => SEVERITY_RANK[x.severity],
      shipment: (x) => shipmentsById.get(x.shipmentId)?.trackingNumber,
      owner: (x) => (x.ownerId ? ownerName(x.ownerId) : null),
      status: (x) => STATUS_RANK[x.status],
      createdAt: (x) => toTime(x.createdAt),
      updatedAt: (x) => toTime(x.updatedAt),
    }),
    [shipmentsById],
  );
  const sorted = useMemo(() => sortRows(filtered, sort, accessors), [filtered, sort, accessors]);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, f.page), pages);
  const rows = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const setFilter = useCallback((patch) => setF({ ...patch, page: 1 }), [setF]);
  const onSort = useCallback((key, additive) => setF({ sort: serializeSort(nextSort(sort, key, additive)) || URL_SCHEMA.sort.default }), [setF, sort]);
  const select = useCallback((id) => setF({ selected: id }), [setF]);
  const filterCount = f.category.length + f.severity.length + f.owner.length + (f.q ? 1 : 0);

  const columns = useMemo(
    () => [
      {
        key: 'id',
        header: 'Exception',
        sortable: true,
        className: 'col-primary',
        render: (x) => (
          <button type="button" className="link-button" onClick={() => select(x.id)}>
            <span className="cell-link mono">{x.id}</span>
            <span className="cell-sub">{x.category}</span>
          </button>
        ),
      },
      { key: 'severity', header: 'Severity', sortable: true, render: (x) => <SeverityTag severity={x.severity} /> },
      {
        key: 'shipment',
        header: 'Shipment',
        sortable: true,
        render: (x) => {
          const s = shipmentsById.get(x.shipmentId);
          return s ? (
            <span>
              <span className="mono">{s.trackingNumber}</span>
              <span className="cell-sub cell-truncate">{s.customer}</span>
            </span>
          ) : '—';
        },
      },
      { key: 'owner', header: 'Owner', sortable: true, render: (x) => (x.ownerId ? ownerName(x.ownerId) : <span className="subtle">Unassigned</span>) },
      { key: 'status', header: 'Status', sortable: true, render: (x) => <StatusBadge status={x.status} /> },
      { key: 'createdAt', header: 'Raised', sortable: true, render: (x) => <span title={formatDate(x.createdAt)}>{formatRelative(x.createdAt, now)}</span> },
      { key: 'updatedAt', header: 'Updated', sortable: true, render: (x) => formatRelative(x.updatedAt, now) },
    ],
    [shipmentsById, select, now],
  );

  const selected = f.selected ? byId.get(f.selected) : null;

  return (
    <div className="page">
      <PageHeader title="Exception Center" description="Triage, assign and resolve operational exceptions across the network." />

      <div className="grid grid--kpi">
        <KpiCard label="Open exceptions" value={formatNumber(summary.open)} icon={AlertTriangle} tone="warning" meta={`${summary.investigating} investigating`} />
        <KpiCard label="Critical open" value={formatNumber(summary.critical)} icon={AlertOctagon} tone="danger" meta={`${summary.high} high severity`} />
        <KpiCard label="Unassigned" value={formatNumber(summary.unassigned)} icon={UserX} tone={summary.unassigned ? 'danger' : 'success'} meta="Open with no owner" />
        <KpiCard label="Resolved" value={formatNumber(summary.resolved)} icon={CheckCircle2} tone="success" meta={`of ${summary.total} total`} />
        <KpiCard label="Avg resolution" value={formatDays(avgResolutionDays)} icon={Clock} tone="primary" meta="Resolved exceptions" info="Mean time from an exception being raised to being resolved." />
        <KpiCard label="Categories affected" value={new Set(exceptions.filter((x) => x.status !== 'Resolved').map((x) => x.category)).size} icon={Layers} tone="neutral" meta="Among open exceptions" />
      </div>

      <Card>
        <div style={{ padding: '8px 16px 0' }}>
          <Tabs
            label="Exception views"
            value={f.view}
            onChange={(view) => setFilter({ view })}
            tabs={[
              { value: 'open', label: 'Open', count: summary.open },
              { value: 'resolved', label: 'Resolved', count: summary.resolved },
              { value: 'all', label: 'All', count: summary.total },
            ]}
          />
        </div>
        <div className="table-toolbar">
          <div className="toolbar">
            <div data-page-search>
              <SearchInput value={f.q} onChange={(q) => setFilter({ q })} placeholder="ID, tracking, customer…" label="Search exceptions" />
            </div>
            <MultiSelect label="Category" icon={Siren} options={EXCEPTION_CATEGORIES} value={f.category} onChange={(category) => setFilter({ category })} />
            <MultiSelect label="Severity" options={[...SEVERITIES].reverse()} value={f.severity} onChange={(severity) => setFilter({ severity })} />
            <MultiSelect label="Owner" options={[{ value: 'none', label: 'Unassigned' }, ...OPS_OWNERS.map((o) => ({ value: o.id, label: o.name }))]} value={f.owner} onChange={(owner) => setFilter({ owner })} />
            {filterCount > 0 && (
              <Button variant="ghost" size="sm" icon={X} onClick={() => setFilter({ q: '', category: [], severity: [], owner: [] })}>
                Clear filters
              </Button>
            )}
          </div>
        </div>
        <DataTable
          caption="Exceptions"
          columns={columns}
          rows={rows}
          sort={sort}
          onSort={onSort}
          empty={
            exceptions.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="No exceptions" description="Exceptions are raised automatically when shipments enter an exceptional status, or reported manually from a shipment." />
            ) : f.view === 'open' && filterCount === 0 ? (
              <EmptyState icon={CheckCircle2} title="Inbox zero" description="There are no open exceptions. Nice work." />
            ) : (
              <EmptyState icon={SearchX} title="No exceptions match" description="Adjust the filters or switch views." />
            )
          }
        />
        {sorted.length > 0 && <Pagination page={page} pageSize={PAGE_SIZE} total={sorted.length} onPageChange={(p) => setF({ page: p })} />}
      </Card>

      {selected && <ExceptionDrawer key={selected.id} exception={selected} shipment={shipmentsById.get(selected.shipmentId)} onClose={() => setF({ selected: '' })} />}
    </div>
  );
}
