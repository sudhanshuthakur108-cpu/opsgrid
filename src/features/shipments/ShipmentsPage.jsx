import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarRange,
  Columns3,
  Download,
  Eye,
  Flag,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Radar,
  RefreshCcw,
  SearchX,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { PageHeader } from '../shared/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { DataTable, nextSort, parseSort, serializeSort, sortRows } from '../../components/ui/DataTable';
import { MultiSelect, Pagination, SearchInput } from '../../components/ui/Controls';
import { Popover, MenuItem } from '../../components/ui/Popover';
import { EmptyState } from '../../components/ui/EmptyState';
import { ConfirmDialog } from '../../components/ui/Modal';
import { PriorityTag, StatusBadge } from '../../components/ui/Badge';
import { useCarriers, useExceptions, useOpsDispatch, usePreferences, useShipments } from '../../context/hooks';
import { useUrlState } from '../../hooks/useUrlState';
import { useNow } from '../../hooks/useNow';
import { bulkUpdateShipments, deleteShipments, updatePreferences } from '../../reducers/actions';
import { ALL_STATUSES, EXCEPTION_STATUS, PRIORITIES, PRIORITY_RANK, SHIPMENT_COLUMNS } from '../../data/constants';
import { formatDate, parseDateInput, toTime } from '../../utils/dates';
import { formatNumber, formatWeight, pluralize } from '../../utils/format';
import { isOverdue } from '../../services/analytics';
import { ShipmentFormModal } from './ShipmentFormModal';
import { StatusChangeDialog } from './StatusChangeDialog';
import { ImportModal } from './ImportModal';
import { exportShipmentsCsv } from './exportShipments';
import { useToast } from '../../components/ui/Toast';

const URL_SCHEMA = {
  q: { default: '' },
  status: { default: [], type: 'list' },
  carrier: { default: [], type: 'list' },
  priority: { default: [], type: 'list' },
  etaFrom: { default: '' },
  etaTo: { default: '' },
  overdue: { default: '' },
  sort: { default: 'createdAt:desc' },
  page: { default: 1, type: 'number' },
  size: { default: 0, type: 'number' },
  new: { default: '' },
  import: { default: '' },
};

const STATUS_ORDER = Object.fromEntries(ALL_STATUSES.map((s, i) => [s, i]));

export function filterShipments(shipments, f, { carriersById, now }) {
  const q = f.q.trim().toLowerCase();
  const etaFrom = f.etaFrom ? parseDateInput(f.etaFrom, 0)?.getTime() : null;
  const etaTo = f.etaTo ? parseDateInput(f.etaTo, 23)?.getTime() + 3599999 : null;
  return shipments.filter((s) => {
    if (q) {
      const hay = `${s.trackingNumber} ${s.customer} ${s.id} ${s.reference ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.status.length && !f.status.includes(s.status)) return false;
    if (f.carrier.length && !f.carrier.includes(s.carrierId)) return false;
    if (f.priority.length && !f.priority.includes(s.priority)) return false;
    const eta = toTime(s.estimatedDelivery);
    if (etaFrom && eta < etaFrom) return false;
    if (etaTo && eta > etaTo) return false;
    if (f.overdue && !isOverdue(s, now)) return false;
    if (!carriersById.has(s.carrierId)) return false;
    return true;
  });
}

export default function ShipmentsPage() {
  const { shipments } = useShipments();
  const { carriers, byId: carriersById } = useCarriers();
  const { byShipment } = useExceptions();
  const prefs = usePreferences();
  const dispatch = useOpsDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow();
  const [f, setF] = useUrlState(URL_SCHEMA);
  const [selected, setSelected] = useState(() => new Set());
  const [editing, setEditing] = useState(null);
  const [statusTargets, setStatusTargets] = useState(null);
  const [deleteTargets, setDeleteTargets] = useState(null);

  const pageSize = f.size || prefs.table.pageSize;
  const sort = useMemo(() => parseSort(f.sort), [f.sort]);
  const visible = prefs.table.visibleColumns;

  const filtered = useMemo(() => filterShipments(shipments, f, { carriersById, now }), [shipments, f, carriersById, now]);

  const accessors = useMemo(
    () => ({
      trackingNumber: (s) => s.trackingNumber,
      customer: (s) => s.customer,
      origin: (s) => s.origin.city,
      destination: (s) => s.destination.city,
      carrier: (s) => carriersById.get(s.carrierId)?.name,
      status: (s) => STATUS_ORDER[s.status],
      priority: (s) => PRIORITY_RANK[s.priority],
      estimatedDelivery: (s) => toTime(s.estimatedDelivery),
      createdAt: (s) => toTime(s.createdAt),
      weightKg: (s) => s.weightKg,
    }),
    [carriersById],
  );
  const sorted = useMemo(() => sortRows(filtered, sort, accessors), [filtered, sort, accessors]);
  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const page = Math.min(Math.max(1, f.page), pageCount);
  const pageRows = useMemo(() => sorted.slice((page - 1) * pageSize, page * pageSize), [sorted, page, pageSize]);

  // Drop selections for rows that no longer exist (deleted, undone…)
  useEffect(() => {
    setSelected((prev) => {
      const ids = new Set(shipments.map((s) => s.id));
      const next = new Set([...prev].filter((id) => ids.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [shipments]);

  const setFilter = useCallback((patch) => setF({ ...patch, page: 1 }), [setF]);
  const onSort = useCallback((key, additive) => setF({ sort: serializeSort(nextSort(sort, key, additive)) || 'createdAt:desc' }), [setF, sort]);
  const toggleRow = useCallback((id) => setSelected((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; }), []);
  const togglePage = useCallback((ids, checked) => setSelected((p) => { const n = new Set(p); ids.forEach((id) => (checked ? n.add(id) : n.delete(id))); return n; }), []);

  const selectedShipments = useMemo(() => shipments.filter((s) => selected.has(s.id)), [shipments, selected]);
  const activeFilterCount = [f.q, f.etaFrom || f.etaTo, f.overdue].filter(Boolean).length + f.status.length + f.carrier.length + f.priority.length;
  const clearFilters = () => setFilter({ q: '', status: [], carrier: [], priority: [], etaFrom: '', etaTo: '', overdue: '' });

  const statusCounts = useMemo(() => {
    const m = {};
    for (const s of shipments) m[s.status] = (m[s.status] ?? 0) + 1;
    return m;
  }, [shipments]);

  const columns = useMemo(() => {
    const all = {
      trackingNumber: {
        key: 'trackingNumber',
        header: 'Tracking ID',
        sortable: true,
        className: 'col-primary',
        render: (s) => {
          const open = (byShipment.get(s.id) ?? []).filter((x) => x.status !== EXCEPTION_STATUS.RESOLVED).length;
          return (
            <span>
              <Link to={`/shipments/${s.id}`} className="cell-link mono">
                {s.trackingNumber}
              </Link>
              {open > 0 && (
                <span className="exc-dot" title={`${open} open exception${open > 1 ? 's' : ''}`}>
                  <Flag size={11} aria-hidden="true" />
                  <span className="sr-only">{open} open exceptions</span>
                </span>
              )}
              <span className="cell-sub">{s.id}</span>
            </span>
          );
        },
      },
      customer: { key: 'customer', header: 'Customer', sortable: true, render: (s) => <span className="cell-truncate" style={{ display: 'inline-block' }}>{s.customer}</span> },
      origin: { key: 'origin', header: 'Origin', sortable: true, render: (s) => <span>{s.origin.city}<span className="cell-sub">{s.origin.region}, {s.origin.country}</span></span> },
      destination: { key: 'destination', header: 'Destination', sortable: true, render: (s) => <span>{s.destination.city}<span className="cell-sub">{s.destination.region}, {s.destination.country}</span></span> },
      carrier: { key: 'carrier', header: 'Carrier', sortable: true, render: (s) => carriersById.get(s.carrierId)?.name ?? '—' },
      status: { key: 'status', header: 'Status', sortable: true, render: (s) => <StatusBadge status={s.status} /> },
      priority: { key: 'priority', header: 'Priority', sortable: true, render: (s) => <PriorityTag priority={s.priority} /> },
      estimatedDelivery: {
        key: 'estimatedDelivery',
        header: 'Est. delivery',
        sortable: true,
        render: (s) => (
          <span className={isOverdue(s, now) ? 'text-danger' : undefined} title={isOverdue(s, now) ? 'Past estimated delivery' : undefined}>
            {formatDate(s.estimatedDelivery)}
            {isOverdue(s, now) && <span className="cell-sub">Overdue</span>}
          </span>
        ),
      },
      createdAt: { key: 'createdAt', header: 'Created', sortable: true, render: (s) => formatDate(s.createdAt) },
      weightKg: { key: 'weightKg', header: 'Weight', sortable: true, className: 'num', render: (s) => formatWeight(s.weightKg) },
    };
    const cols = SHIPMENT_COLUMNS.filter((c) => c.required || visible.includes(c.key)).map((c) => all[c.key]);
    cols.push({
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'col-actions',
      mobileLabel: false,
      render: (s) => (
        <Popover
          fixed
          label={`Actions for ${s.trackingNumber}`}
          trigger={({ props }) => (
            <button type="button" className="btn btn--ghost btn--icon btn--sm" aria-label={`Actions for ${s.trackingNumber}`} {...props}>
              <MoreHorizontal size={16} aria-hidden="true" />
            </button>
          )}
        >
          {({ close }) => (
            <div role="menu">
              <MenuItem icon={Eye} onClick={() => navigate(`/shipments/${s.id}`)}>View details</MenuItem>
              <MenuItem icon={Radar} onClick={() => navigate(`/tracking?q=${s.trackingNumber}`)}>Track</MenuItem>
              <MenuItem icon={Pencil} onClick={() => { close(); setEditing(s); }}>Edit</MenuItem>
              <MenuItem icon={RefreshCcw} onClick={() => { close(); setStatusTargets([s]); }}>Update status</MenuItem>
              <div className="menu-sep" />
              <MenuItem icon={Trash2} danger onClick={() => { close(); setDeleteTargets([s]); }}>Delete</MenuItem>
            </div>
          )}
        </Popover>
      ),
    });
    return cols;
  }, [visible, carriersById, byShipment, navigate, now]);

  const confirmDelete = () => {
    const ids = deleteTargets.map((s) => s.id);
    dispatch(deleteShipments(ids));
    toast.success(ids.length === 1 ? 'Shipment deleted' : `${ids.length} shipments deleted`, 'Use Undo to restore.');
    setSelected((p) => { const n = new Set(p); ids.forEach((id) => n.delete(id)); return n; });
    setDeleteTargets(null);
  };

  const bulkUpdate = (changes, message) => {
    dispatch(bulkUpdateShipments({ ids: [...selected], changes }));
    toast.success(message, pluralize(selected.size, 'shipment'));
  };

  const linkedExceptions = deleteTargets ? deleteTargets.reduce((n, s) => n + (byShipment.get(s.id)?.length ?? 0), 0) : 0;

  return (
    <div className="page">
      <PageHeader
        title="Shipments"
        description={`${formatNumber(shipments.length)} shipments across ${carriers.length} carriers`}
        actions={
          <>
            <Button icon={Upload} onClick={() => setF({ import: '1' })}>Import</Button>
            <Button icon={Download} onClick={() => exportShipmentsCsv({ shipments: sorted, carriers, dispatch, scope: activeFilterCount ? 'filtered view' : 'all shipments' })} disabled={!sorted.length}>
              Export{activeFilterCount ? ` ${formatNumber(sorted.length)}` : ''}
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => setF({ new: '1' })}>New shipment</Button>
          </>
        }
      />

      <Card>
        <div className="table-toolbar">
          <div className="toolbar">
            <div data-page-search>
              <SearchInput value={f.q} onChange={(q) => setFilter({ q })} placeholder="Tracking number, customer, ID…" label="Search shipments by tracking number or customer" />
            </div>
            <MultiSelect label="Status" icon={RefreshCcw} options={ALL_STATUSES.map((s) => ({ value: s, label: s, count: statusCounts[s] ?? 0 }))} value={f.status} onChange={(status) => setFilter({ status })} />
            <MultiSelect label="Carrier" icon={Truck} options={carriers.map((c) => ({ value: c.id, label: c.name }))} value={f.carrier} onChange={(carrier) => setFilter({ carrier })} />
            <MultiSelect label="Priority" icon={Flag} options={PRIORITIES} value={f.priority} onChange={(priority) => setFilter({ priority })} />
            <Popover
              align="left"
              label="Estimated delivery date filter"
              trigger={({ props }) => (
                <button type="button" className="btn btn--sm filter-btn" data-active={Boolean(f.etaFrom || f.etaTo)} {...props}>
                  <CalendarRange size={14} aria-hidden="true" /> ETA
                </button>
              )}
            >
              <div className="stack" style={{ padding: 10, width: 240, gap: 10 }}>
                <label className="field">
                  <span className="field__label">Estimated delivery from</span>
                  <input type="date" className="input input--sm" value={f.etaFrom} max={f.etaTo || undefined} onChange={(e) => setFilter({ etaFrom: e.target.value })} />
                </label>
                <label className="field">
                  <span className="field__label">to</span>
                  <input type="date" className="input input--sm" value={f.etaTo} min={f.etaFrom || undefined} onChange={(e) => setFilter({ etaTo: e.target.value })} />
                </label>
                <label className="check-row">
                  <input type="checkbox" className="checkbox" checked={Boolean(f.overdue)} onChange={(e) => setFilter({ overdue: e.target.checked ? '1' : '' })} />
                  Only overdue (past ETA, not delivered)
                </label>
              </div>
            </Popover>
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" icon={X} onClick={clearFilters}>
                Clear filters
              </Button>
            )}
            <div className="toolbar__grow" />
            <Popover
              label="Visible columns"
              trigger={({ props }) => <Button size="sm" icon={Columns3} {...props}>Columns</Button>}
            >
              <div className="menu-label">Visible columns</div>
              {SHIPMENT_COLUMNS.map((c) => (
                <label key={c.key} className="multi-select__option">
                  <input
                    type="checkbox"
                    className="checkbox"
                    disabled={c.required}
                    checked={c.required || visible.includes(c.key)}
                    onChange={(e) => {
                      const next = e.target.checked ? [...visible, c.key] : visible.filter((k) => k !== c.key);
                      dispatch(updatePreferences({ table: { visibleColumns: next } }));
                    }}
                  />
                  {c.label}
                </label>
              ))}
            </Popover>
          </div>
          {(f.status.length > 0 || f.carrier.length > 0 || f.priority.length > 0 || f.overdue) && (
            <div className="row row--wrap" style={{ gap: 6, marginTop: 10 }} aria-label="Active filters">
              {f.status.map((s) => <Chip key={s} label={`Status: ${s}`} onRemove={() => setFilter({ status: f.status.filter((x) => x !== s) })} />)}
              {f.carrier.map((c) => <Chip key={c} label={`Carrier: ${carriersById.get(c)?.name ?? c}`} onRemove={() => setFilter({ carrier: f.carrier.filter((x) => x !== c) })} />)}
              {f.priority.map((p) => <Chip key={p} label={`Priority: ${p}`} onRemove={() => setFilter({ priority: f.priority.filter((x) => x !== p) })} />)}
              {f.overdue && <Chip label="Overdue only" onRemove={() => setFilter({ overdue: '' })} />}
            </div>
          )}
        </div>

        {selected.size > 0 && (
          <div className="bulk-bar" role="region" aria-label="Bulk actions">
            <span className="bulk-bar__count">{pluralize(selected.size, 'selected', 'selected')}</span>
            {selected.size < sorted.length && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSelected(new Set(sorted.map((s) => s.id)))}>
                Select all {formatNumber(sorted.length)} matching
              </button>
            )}
            <Button size="sm" icon={RefreshCcw} onClick={() => setStatusTargets(selectedShipments)}>Update status</Button>
            <Popover label="Set priority" trigger={({ props }) => <Button size="sm" icon={Flag} {...props}>Priority</Button>}>
              {({ close }) => (
                <div role="menu">
                  {PRIORITIES.map((p) => (
                    <MenuItem key={p} onClick={() => { bulkUpdate({ priority: p }, `Priority set to ${p}`); close(); }}>{p}</MenuItem>
                  ))}
                </div>
              )}
            </Popover>
            <Popover label="Assign carrier" trigger={({ props }) => <Button size="sm" icon={Truck} {...props}>Carrier</Button>}>
              {({ close }) => (
                <div role="menu" style={{ maxHeight: 300, overflowY: 'auto' }}>
                  {carriers.filter((c) => c.status !== 'Suspended').map((c) => (
                    <MenuItem key={c.id} onClick={() => { bulkUpdate({ carrierId: c.id }, `Carrier changed to ${c.name}`); close(); }}>{c.name}</MenuItem>
                  ))}
                </div>
              )}
            </Popover>
            <Button size="sm" icon={Download} onClick={() => exportShipmentsCsv({ shipments: selectedShipments, carriers, dispatch, scope: 'selection' })}>Export</Button>
            <Button size="sm" icon={Trash2} onClick={() => setDeleteTargets(selectedShipments)} className="text-danger">Delete</Button>
            <div className="toolbar__grow" />
            <Button size="sm" variant="ghost" icon={X} onClick={() => setSelected(new Set())}>Clear</Button>
          </div>
        )}

        <DataTable
          caption="Shipments"
          columns={columns}
          rows={pageRows}
          sort={sort}
          onSort={onSort}
          selectable
          selectedIds={selected}
          onToggleRow={toggleRow}
          onTogglePage={togglePage}
          rowLabel={(s) => s.trackingNumber}
          empty={
            shipments.length === 0 ? (
              <EmptyState icon={Package} title="No shipments yet" description="Create your first shipment or import a CSV file." action={<Button variant="primary" icon={Plus} onClick={() => setF({ new: '1' })}>New shipment</Button>} />
            ) : (
              <EmptyState icon={SearchX} title="No shipments match these filters" description="Try a different search term or remove some filters." action={<Button onClick={clearFilters}>Clear filters</Button>} />
            )
          }
        />
        {sorted.length > 0 && (
          <Pagination page={page} pageSize={pageSize} total={sorted.length} onPageChange={(p) => setF({ page: p })} onPageSizeChange={(size) => { setF({ size, page: 1 }); dispatch(updatePreferences({ table: { pageSize: size } })); }} />
        )}
      </Card>
      {sort.length > 0 && <p className="subtle" style={{ fontSize: 12 }}>Tip: Shift+click a column header to add a secondary sort.</p>}

      {f.new === '1' && <ShipmentFormModal open onClose={() => setF({ new: '' })} />}
      {editing && <ShipmentFormModal key={editing.id} open shipment={editing} onClose={() => setEditing(null)} />}
      {f.import === '1' && <ImportModal open onClose={() => setF({ import: '' })} />}
      {statusTargets && <StatusChangeDialog open shipments={statusTargets} onClose={() => setStatusTargets(null)} />}
      <ConfirmDialog
        open={Boolean(deleteTargets)}
        title={deleteTargets?.length === 1 ? `Delete ${deleteTargets[0].trackingNumber}?` : `Delete ${deleteTargets?.length ?? 0} shipments?`}
        description={`This removes the shipment${deleteTargets?.length === 1 ? '' : 's'}${linkedExceptions ? ` and ${pluralize(linkedExceptions, 'linked exception')}` : ''}. You can undo this from the top bar.`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTargets(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function Chip({ label, onRemove }) {
  return (
    <span className="chip">
      {label}
      <button type="button" onClick={onRemove} aria-label={`Remove filter ${label}`}>
        <X size={12} aria-hidden="true" />
      </button>
    </span>
  );
}
