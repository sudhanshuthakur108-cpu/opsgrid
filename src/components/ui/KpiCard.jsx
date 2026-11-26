import { memo } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { InfoTip } from './InfoTip';

/**
 * KPI tile. `delta` = { value, label } from formatDelta; `goodWhen` says
 * whether an increase is good ('up') or bad ('down') for colouring. The
 * arrow + sign carry direction, so colour is never the only signal.
 */
export const KpiCard = memo(function KpiCard({ label, value, icon: Icon, tone = 'neutral', delta, goodWhen = 'up', meta, info, compareLabel = 'vs prior period' }) {
  let deltaClass = 'delta--flat';
  let Arrow = Minus;
  if (delta && Math.abs(delta.value) >= 0.05) {
    const up = delta.value > 0;
    Arrow = up ? ArrowUpRight : ArrowDownRight;
    if (goodWhen === 'neutral') deltaClass = 'delta--flat';
    else deltaClass = up === (goodWhen === 'up') ? 'delta--good' : 'delta--bad';
  }
  return (
    <div className="card kpi">
      <div className="kpi__label">
        {Icon && (
          <span className={`kpi__icon kpi__icon--${tone}`}>
            <Icon size={13} aria-hidden="true" />
          </span>
        )}
        {label}
        {info && <InfoTip label={`${label} definition`}>{info}</InfoTip>}
      </div>
      <div className="kpi__value tabular">{value}</div>
      <div className="kpi__meta">
        {delta ? (
          <>
            <span className={`delta ${deltaClass}`}>
              <Arrow size={13} aria-hidden="true" />
              {delta.label}
            </span>
            <span>{compareLabel}</span>
          </>
        ) : (
          meta
        )}
      </div>
    </div>
  );
});
