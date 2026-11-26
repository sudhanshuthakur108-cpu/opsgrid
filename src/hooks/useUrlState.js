import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Typed URL query-state. `schema` maps keys to { default, type: 'string'|'number'|'list' }.
 * Default values are omitted from the URL to keep links short. Updates use
 * `replace` so filter tweaks don't flood browser history.
 */
export function useUrlState(schema) {
  const [params, setParams] = useSearchParams();

  const values = useMemo(() => {
    const out = {};
    for (const [key, def] of Object.entries(schema)) {
      const raw = params.get(key);
      if (raw === null || raw === '') out[key] = def.default;
      else if (def.type === 'number') {
        const n = Number(raw);
        out[key] = Number.isFinite(n) ? n : def.default;
      } else if (def.type === 'list') out[key] = raw.split(',').filter(Boolean);
      else out[key] = raw;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const update = useCallback(
    (patch) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            const def = schema[key];
            const isDefault = def && (Array.isArray(value) ? value.length === 0 : value === def.default);
            if (value === null || value === undefined || value === '' || isDefault) next.delete(key);
            else next.set(key, Array.isArray(value) ? value.join(',') : String(value));
          }
          return next;
        },
        { replace: true },
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setParams],
  );

  return [values, update];
}
