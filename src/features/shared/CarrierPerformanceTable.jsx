import { memo } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/ui/Badge';
import { formatDays, formatNumber, formatPercent } from '../../utils/format';

const rateTone = (r) => (r === null ? '' : r >= 0.9 ? 'success' : r >= 0.8 ? 'warning' : 'danger');

/** Compact carrier scorecard used on the dashboard and analytics workspace. */
export const CarrierPerformanceTable = memo(function CarrierPerformanceTable({ rows, showStatus = false }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Carrier</th>
            {showStatus && <th scope="col">Status</th>}
            <th scope="col" className="num">Shipments</th>
            <th scope="col" style={{ minWidth: 140 }}>On-time</th>
            <th scope="col" className="num">Success</th>
            <th scope="col" className="num">Avg transit</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.carrierId}>
              <td>
                <Link to={`/carriers?carrier=${r.carrierId}`} className="cell-link">
                  {r.name}
                </Link>
                <span className="cell-sub">{r.code} · {r.mode}</span>
              </td>
              {showStatus && (
                <td>
                  <StatusBadge status={r.status} />
                </td>
              )}
              <td className="num">{formatNumber(r.total)}</td>
              <td>
                <div className="row" style={{ gap: 8 }}>
                  <div className="progress" style={{ flex: 1, minWidth: 60 }} aria-hidden="true">
                    <div className={`progress__bar progress__bar--${rateTone(r.onTimeRate)}`} style={{ width: `${(r.onTimeRate ?? 0) * 100}%` }} />
                  </div>
                  <span className="tabular" style={{ width: 46, textAlign: 'right' }}>{formatPercent(r.onTimeRate, 0)}</span>
                </div>
              </td>
              <td className="num">{formatPercent(r.successRate, 0)}</td>
              <td className="num">{formatDays(r.avgDeliveryDays)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
