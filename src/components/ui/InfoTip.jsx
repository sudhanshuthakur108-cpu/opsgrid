import { Info } from 'lucide-react';
import { useId } from 'react';

/** Small keyboard-accessible tooltip used for metric definitions. */
export function InfoTip({ children, label = 'Metric definition' }) {
  const id = useId();
  return (
    <span className="tip" tabIndex={0} aria-describedby={id} aria-label={label}>
      <Info size={13} aria-hidden="true" />
      <span className="tip__bubble" role="tooltip" id={id}>
        {children}
      </span>
    </span>
  );
}
