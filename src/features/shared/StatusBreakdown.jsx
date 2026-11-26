import { memo } from 'react';
import { Link } from 'react-router-dom';
import { useChartTheme } from '../../components/charts/chartTheme';
import { formatNumber, formatPercent } from '../../utils/format';

/**
 * Status distribution as a ranked bar list. Nine statuses are too many for a
 * pie/donut, so each row pairs the status label with a proportional bar.
 */
export const StatusBreakdown = memo(function StatusBreakdown({ data, linkFilters = true }) {
  const t = useChartTheme();
  const total = data.reduce((s, d) => s + d.count, 0);
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <ul className="bar-list" aria-label="Shipment status distribution">
      {[...data]
        .sort((a, b) => b.count - a.count)
        .map((d) => (
          <li key={d.status} className="bar-list__row">
            <span className="row" style={{ gap: 8, minWidth: 0 }}>
              <span className="chart-legend__swatch" style={{ '--swatch': t.status[d.status] }} aria-hidden="true" />
              {linkFilters ? (
                <Link to={`/shipments?status=${encodeURIComponent(d.status)}`} className="cell-link" style={{ fontWeight: 400 }}>
                  {d.status}
                </Link>
              ) : (
                d.status
              )}
            </span>
            <span className="bar-list__track" title={`${d.count} shipments`}>
              <span className="bar-list__fill" style={{ display: 'block', width: `${(d.count / max) * 100}%`, '--fill': t.status[d.status] }} />
            </span>
            <span className="bar-list__value">
              {formatNumber(d.count)} <span className="subtle">{formatPercent(d.count / total, 0)}</span>
            </span>
          </li>
        ))}
    </ul>
  );
});
