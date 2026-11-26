import { useEffect } from 'react';

/** Calls `onOutside` for pointer-downs outside `ref` and for Escape, while `active`. */
export function useClickOutside(ref, onOutside, active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const onPointer = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onOutside(e);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onOutside(e);
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, onOutside, active]);
}
