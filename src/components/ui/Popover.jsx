import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';

/**
 * Click-to-open popover with outside-click and Escape dismissal.
 * `trigger` is a render function receiving { open, toggle, props }.
 *
 * `fixed` positions the panel relative to the viewport so it can escape
 * scroll containers (e.g. row menus inside a horizontally scrollable table);
 * it flips upward when there isn't room below and closes on scroll/resize.
 */
export function Popover({ trigger, children, align = 'right', className = '', panelClassName = '', label, fixed = false }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState(null);
  const ref = useRef(null);
  const panelRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);

  useLayoutEffect(() => {
    if (!open || !fixed || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const panelHeight = panelRef.current?.offsetHeight ?? 240;
    const below = window.innerHeight - rect.bottom;
    const up = below < panelHeight + 12 && rect.top > panelHeight + 12;
    // Unused sides must be 'auto' so the stylesheet's absolute offsets don't apply.
    setCoords({
      top: up ? 'auto' : rect.bottom + 6,
      bottom: up ? window.innerHeight - rect.top + 6 : 'auto',
      right: align === 'right' ? window.innerWidth - rect.right : 'auto',
      left: align === 'left' ? rect.left : 'auto',
    });
  }, [open, fixed, align]);

  useEffect(() => {
    if (!open || !fixed) return undefined;
    const onMove = (e) => {
      if (panelRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open, fixed]);

  useEffect(() => {
    if (!open) setCoords(null);
  }, [open]);

  const style = fixed ? { position: 'fixed', ...(coords ?? { visibility: 'hidden', top: 0, left: 0 }) } : undefined;

  return (
    <div className={`popover-anchor ${className}`} ref={ref}>
      {trigger({
        open,
        toggle: () => setOpen((o) => !o),
        props: { 'aria-expanded': open, 'aria-haspopup': 'true', onClick: () => setOpen((o) => !o) },
      })}
      {open && (
        <div ref={panelRef} className={`popover ${align === 'left' ? 'popover--left' : ''} ${panelClassName}`} role="dialog" aria-label={label} style={style}>
          {typeof children === 'function' ? children({ close }) : children}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ icon: Icon, children, onClick, danger, ...rest }) {
  return (
    <button type="button" role="menuitem" className={`menu-item ${danger ? 'menu-item--danger' : ''}`} onClick={onClick} {...rest}>
      {Icon && <Icon size={15} aria-hidden="true" />}
      {children}
    </button>
  );
}
