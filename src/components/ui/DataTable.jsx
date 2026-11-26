import { memo, useEffect, useRef } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';

/**
 * Presentational data table. Sorting, filtering and pagination state is owned
 * by the caller (usually URL state) so the table stays reusable.
 *
 * - Multi-column sort: click a header to sort by it, Shift+click to add it as
 *   a secondary key. `sort` is an ordered array of { key, dir }.
 * - Row selection with a tri-state "select page" checkbox.
 * - Collapses into stacked cards on narrow screens (`data-label`).
 */
function HeaderCell({ column, sortIndex, dir, multi, onSort }) {
  if (!column.sortable) return <th scope="col" className={column.className}>{column.header}</th>;
  const Icon = dir === 'asc' ? ArrowUp : dir === 'desc' ? ArrowDown : ChevronsUpDown;
  const ariaSort = dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none';
  return (
    <th scope="col" className={column.className} aria-sort={ariaSort}>
      <button
        type="button"
        className="th-sort"
        data-active={Boolean(dir)}
        onClick={(e) => onSort(column.key, e.shiftKey)}
        title="Click to sort · Shift+click to add a secondary sort"
      >
        {column.header}
        <Icon size={12} aria-hidden="true" />
        {multi && sortIndex >= 0 && <span className="th-sort__order">{sortIndex + 1}</span>}
      </button>
    </th>
  );
}

function SelectAll({ checked, indeterminate, onChange }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return <input ref={ref} type="checkbox" className="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label="Select all rows on this page" />;
}

export const DataTable = memo(function DataTable({
  columns,
  rows,
  getRowId = (r) => r.id,
  sort = [],
  onSort,
  selectable = false,
  selectedIds,
  onToggleRow,
  onTogglePage,
  empty,
  caption,
  rowLabel = (r) => getRowId(r),
}) {
  const pageIds = rows.map(getRowId);
  const selectedOnPage = selectable ? pageIds.filter((id) => selectedIds.has(id)).length : 0;
  const allChecked = selectable && rows.length > 0 && selectedOnPage === rows.length;

  return (
    <div className="table-wrap">
      <table className="table table--responsive">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {selectable && (
              <th scope="col" className="col-check">
                <SelectAll checked={allChecked} indeterminate={selectedOnPage > 0 && !allChecked} onChange={(c) => onTogglePage(pageIds, c)} />
              </th>
            )}
            {columns.map((col) => {
              const idx = sort.findIndex((s) => s.key === col.key);
              return <HeaderCell key={col.key} column={col} sortIndex={idx} dir={sort[idx]?.dir} multi={sort.length > 1} onSort={onSort} />;
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const id = getRowId(row);
            const selected = selectable && selectedIds.has(id);
            return (
              <tr key={id} data-selected={selected || undefined}>
                {selectable && (
                  <td className="col-check">
                    <input type="checkbox" className="checkbox" checked={selected} onChange={() => onToggleRow(id)} aria-label={`Select ${rowLabel(row)}`} />
                  </td>
                )}
                {columns.map((col) => (
                  <td key={col.key} className={col.className} data-label={col.mobileLabel === false ? undefined : col.header}>
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.length === 0 && empty}
    </div>
  );
});

/** Apply an ordered multi-key sort using per-column accessors. */
export function sortRows(rows, sort, accessors) {
  if (!sort.length) return rows;
  return [...rows].sort((a, b) => {
    for (const { key, dir } of sort) {
      const get = accessors[key];
      if (!get) continue;
      const va = get(a);
      const vb = get(b);
      let cmp;
      if (va === vb) cmp = 0;
      else if (va === null || va === undefined) cmp = 1;
      else if (vb === null || vb === undefined) cmp = -1;
      else if (typeof va === 'number' && typeof vb === 'number') cmp = va - vb;
      else cmp = String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: 'base' });
      if (cmp !== 0) return dir === 'desc' ? -cmp : cmp;
    }
    return 0;
  });
}

/** "key:dir,key:dir" <-> [{ key, dir }] for URL state. */
export const parseSort = (value) =>
  (value || '')
    .split(',')
    .filter(Boolean)
    .map((part) => {
      const [key, dir] = part.split(':');
      return { key, dir: dir === 'desc' ? 'desc' : 'asc' };
    });

export const serializeSort = (sort) => sort.map((s) => `${s.key}:${s.dir}`).join(',');

/**
 * Header click semantics:
 *  - plain click: sort by this column only, toggling asc ↔ desc;
 *  - shift+click: add as the next sort key, then asc → desc → removed.
 */
export function nextSort(sort, key, additive) {
  const existing = sort.find((s) => s.key === key);
  const cycle = (s) => (s.dir === 'asc' ? { key, dir: 'desc' } : null);
  if (!additive) {
    if (!existing) return [{ key, dir: 'asc' }];
    return [{ key, dir: existing.dir === 'asc' ? 'desc' : 'asc' }];
  }
  if (!existing) return [...sort, { key, dir: 'asc' }];
  return sort.map((s) => (s.key === key ? cycle(s) : s)).filter(Boolean);
}
