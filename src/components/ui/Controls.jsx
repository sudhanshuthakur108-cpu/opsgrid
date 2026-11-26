import { memo, useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Popover } from './Popover';
import { IconButton } from './Button';
import { DATE_PRESETS } from '../../data/constants';
import { formatNumber } from '../../utils/format';

/**
 * Search box with a debounced `onChange`. Local state keeps typing snappy;
 * the parent (often URL state) only updates once the user pauses.
 */
export function SearchInput({ value, onChange, placeholder = 'Search…', delay = 250, label = 'Search', inputRef, width = 260 }) {
  const [draft, setDraft] = useState(value ?? '');
  const debounced = useDebouncedValue(draft, delay);

  useEffect(() => {
    setDraft(value ?? '');
  }, [value]);

  useEffect(() => {
    if (debounced !== (value ?? '')) onChange(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  return (
    <div className="input-icon" style={{ width, maxWidth: '100%' }}>
      <Search size={15} aria-hidden="true" />
      <input
        ref={inputRef}
        className="input"
        type="search"
        value={draft}
        placeholder={placeholder}
        aria-label={label}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && draft) {
            e.stopPropagation();
            setDraft('');
            onChange('');
          }
        }}
      />
      {draft && (
        <span className="input-icon__clear">
          <IconButton
            icon={X}
            size="sm"
            label="Clear search"
            onClick={() => {
              setDraft('');
              onChange('');
            }}
          />
        </span>
      )}
    </div>
  );
}

export function SegmentedControl({ options, value, onChange, label }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} title={o.title}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}>
          {t.label}
          {t.count !== undefined && <span className="tabs__count">{formatNumber(t.count)}</span>}
        </button>
      ))}
    </div>
  );
}

/** Multi-value filter dropdown. */
export function MultiSelect({ label, options, value, onChange, icon: Icon }) {
  const count = value.length;
  return (
    <Popover
      align="left"
      label={`${label} filter`}
      trigger={({ props }) => (
        <button type="button" className="btn btn--sm filter-btn" data-active={count > 0} {...props}>
          {Icon && <Icon size={14} aria-hidden="true" />}
          {label}
          {count > 0 && <span className="filter-btn__count">{count}</span>}
          <ChevronDown size={13} aria-hidden="true" />
        </button>
      )}
    >
      <div className="multi-select__list" role="group" aria-label={label}>
        {options.map((o) => {
          const opt = typeof o === 'string' ? { value: o, label: o } : o;
          const checked = value.includes(opt.value);
          return (
            <label key={opt.value} className="multi-select__option">
              <input
                type="checkbox"
                className="checkbox"
                checked={checked}
                onChange={() => onChange(checked ? value.filter((v) => v !== opt.value) : [...value, opt.value])}
              />
              <span style={{ flex: 1 }}>{opt.label}</span>
              {opt.count !== undefined && <span className="subtle tabular">{opt.count}</span>}
            </label>
          );
        })}
      </div>
      {count > 0 && (
        <>
          <div className="menu-sep" />
          <button type="button" className="menu-item" onClick={() => onChange([])}>
            Clear selection
          </button>
        </>
      )}
    </Popover>
  );
}

/**
 * Date range control: presets in a segmented control plus an optional custom
 * range (YYYY-MM-DD inputs). `value` is { preset } or { from, to }.
 */
export function DateRangeControl({ value, onChange, presets = DATE_PRESETS, allowCustom = true }) {
  const isCustom = Boolean(value.from && value.to);
  const [from, setFrom] = useState(value.from ?? '');
  const [to, setTo] = useState(value.to ?? '');
  useEffect(() => {
    setFrom(value.from ?? '');
    setTo(value.to ?? '');
  }, [value.from, value.to]);
  const invalid = from && to && from > to;

  return (
    <div className="row row--wrap" style={{ gap: 8 }}>
      <SegmentedControl
        label="Date range"
        value={isCustom ? 'custom' : value.preset}
        onChange={(preset) => onChange({ preset })}
        options={presets.map((p) => ({ value: p.key, label: p.label, title: p.description }))}
      />
      {allowCustom && (
        <Popover
          label="Custom date range"
          trigger={({ props }) => (
            <button type="button" className="btn btn--sm filter-btn" data-active={isCustom} {...props}>
              {isCustom ? `${value.from} → ${value.to}` : 'Custom'}
              <ChevronDown size={13} aria-hidden="true" />
            </button>
          )}
        >
          {({ close }) => (
            <form
              className="stack"
              style={{ padding: 10, gap: 10, width: 240 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (!from || !to || invalid) return;
                onChange({ from, to });
                close();
              }}
            >
              <label className="field">
                <span className="field__label">From</span>
                <input className="input input--sm" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="field">
                <span className="field__label">To</span>
                <input className="input input--sm" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
              </label>
              {invalid && <span className="field__error">Start date must be before end date.</span>}
              <button type="submit" className="btn btn--primary btn--sm" disabled={!from || !to || invalid}>
                Apply range
              </button>
            </form>
          )}
        </Popover>
      )}
    </div>
  );
}

function pageWindow(page, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= total - 2) [total - 1, total - 2, total - 3].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });
  return out;
}

export const Pagination = memo(function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange, pageSizes = [10, 25, 50, 100] }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  return (
    <nav className="pagination" aria-label="Pagination">
      <div className="row">
        <span className="tabular">
          {formatNumber(start)}–{formatNumber(end)} of {formatNumber(total)}
        </span>
        {onPageSizeChange && (
          <label className="row" style={{ gap: 6 }}>
            <span className="sr-only">Rows per page</span>
            <select className="select select--sm" style={{ width: 84 }} value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))}>
              {pageSizes.map((s) => (
                <option key={s} value={s}>
                  {s} / page
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="pagination__pages">
        <button type="button" className="pagination__page" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
          <ChevronLeft size={14} aria-hidden="true" />
        </button>
        {pageWindow(page, pages).map((p) =>
          typeof p === 'string' ? (
            <span key={p} className="subtle" aria-hidden="true">
              …
            </span>
          ) : (
            <button key={p} type="button" className="pagination__page" aria-current={p === page ? 'page' : undefined} onClick={() => onPageChange(p)}>
              {p}
            </button>
          ),
        )}
        <button type="button" className="pagination__page" disabled={page >= pages} onClick={() => onPageChange(page + 1)} aria-label="Next page">
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
});
