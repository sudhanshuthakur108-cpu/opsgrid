import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { previousRange, resolveRange } from '../../utils/dates';
import { DATE_PRESETS } from '../../data/constants';

/**
 * Date range kept in the URL (?range=30d or ?from=YYYY-MM-DD&to=YYYY-MM-DD)
 * so filtered views are shareable and survive reloads.
 */
export function useRangeParam(defaultPreset = '30d', now) {
  const [params, setParams] = useSearchParams();
  const fromParam = params.get('from');
  const toParam = params.get('to');
  const presetParam = params.get('range');
  const preset = DATE_PRESETS.some((p) => p.key === presetParam) ? presetParam : defaultPreset;

  const value = useMemo(() => (fromParam && toParam ? { from: fromParam, to: toParam } : { preset }), [fromParam, toParam, preset]);
  // Recompute bounds when the minute changes (now) so "last 7 days" stays current.
  const nowKey = now ? Math.floor(now.getTime() / 60000) : 0;
  const resolved = useMemo(() => resolveRange(value, now ?? new Date()), [value, nowKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const previous = useMemo(() => previousRange(resolved), [resolved]);

  const setRange = useCallback(
    (next) => {
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          p.delete('range');
          p.delete('from');
          p.delete('to');
          if (next.from && next.to) {
            p.set('from', next.from);
            p.set('to', next.to);
          } else if (next.preset && next.preset !== defaultPreset) p.set('range', next.preset);
          return p;
        },
        { replace: true },
      );
    },
    [setParams, defaultPreset],
  );

  return { value, resolved, previous, setRange };
}
