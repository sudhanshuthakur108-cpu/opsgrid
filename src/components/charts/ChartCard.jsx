import { useState } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { InfoTip } from '../ui/InfoTip';
import { EmptyState } from '../ui/EmptyState';

/**
 * Frame for every chart: title, metric definition, legend (always for ≥2
 * series), an accessible table view, and an empty state when there's no data.
 */
export function ChartCard({ title, subtitle, info, legend, table, isEmpty, emptyText = 'No shipments match the selected range.', actions, children, className = '' }) {
  const [view, setView] = useState('chart');
  return (
    <Card className={className}>
      <CardHeader
        title={title}
        subtitle={subtitle}
        info={info && <InfoTip label={`${title} definition`}>{info}</InfoTip>}
        actions={
          <>
            {actions}
            {table && !isEmpty && (
              <button
                type="button"
                className="btn btn--ghost btn--icon btn--sm"
                onClick={() => setView((v) => (v === 'chart' ? 'table' : 'chart'))}
                aria-label={view === 'chart' ? `Show ${title} as table` : `Show ${title} as chart`}
                title={view === 'chart' ? 'View as table' : 'View as chart'}
              >
                {view === 'chart' ? <Table2 size={15} aria-hidden="true" /> : <BarChart3 size={15} aria-hidden="true" />}
              </button>
            )}
          </>
        }
      />
      <div className="card__body chart-body">
        {isEmpty ? (
          <EmptyState compact icon={BarChart3} title="No data for this view" description={emptyText} />
        ) : view === 'table' && table ? (
          <ChartTable {...table} />
        ) : (
          <>
            {legend && legend.length > 1 && <ChartLegend items={legend} />}
            {children}
          </>
        )}
      </div>
    </Card>
  );
}

export function ChartLegend({ items }) {
  return (
    <ul className="chart-legend" aria-label="Legend">
      {items.map((item) => (
        <li key={item.label}>
          <span className={`chart-legend__swatch ${item.dashed ? 'chart-legend__swatch--dashed' : ''}`} style={{ '--swatch': item.color }} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

function ChartTable({ columns, rows }) {
  return (
    <div className="table-wrap" style={{ maxHeight: 280 }}>
      <table className="table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={c.numeric ? 'num' : undefined}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.key ?? i}>
              {columns.map((c) => (
                <td key={c.key} className={c.numeric ? 'num' : undefined}>
                  {c.format ? c.format(r[c.key], r) : r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Shared Recharts tooltip body — values in text ink, colour only on the swatch. */
export function ChartTooltip({ active, payload, label, formatter, labelFormatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__label">{labelFormatter ? labelFormatter(label, payload) : label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="chart-tooltip__row">
          <span className="chart-legend__swatch" style={{ '--swatch': p.color ?? p.payload?.fill }} aria-hidden="true" />
          <span className="chart-tooltip__name">{p.name}</span>
          <span className="chart-tooltip__value tabular">{formatter ? formatter(p.value, p.dataKey, p.payload) : p.value}</span>
        </div>
      ))}
    </div>
  );
}
