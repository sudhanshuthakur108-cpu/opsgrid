import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { Button, IconButton } from './Button';

/**
 * Accessible dialog: portal, focus trap, Escape and backdrop dismissal,
 * focus restoration to the opener. `variant="drawer"` slides in from the right.
 */
export function Modal({ open, onClose, title, description, children, footer, size, variant = 'modal', labelledBy }) {
  const ref = useRef(null);
  const titleId = useId();
  useFocusTrap(ref, open);
  if (!open) return null;

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose?.();
    }
  };

  const panelClass = variant === 'drawer' ? 'drawer' : `modal ${size ? `modal--${size}` : ''}`;
  return createPortal(
    <div
      className={`overlay ${variant === 'drawer' ? 'overlay--drawer' : ''}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      onKeyDown={onKeyDown}
    >
      <div ref={ref} className={panelClass} role="dialog" aria-modal="true" aria-labelledby={labelledBy ?? titleId} tabIndex={-1}>
        {title && (
          <div className="modal__header">
            <div style={{ minWidth: 0 }}>
              <h2 id={titleId}>{title}</h2>
              {description && <p>{description}</p>}
            </div>
            <IconButton icon={X} label="Close dialog" size="sm" onClick={onClose} />
          </div>
        )}
        {children}
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export const ModalBody = ({ children, style }) => (
  <div className="modal__body" style={style}>
    {children}
  </div>
);

/** Confirmation dialog for destructive or exceptional operations. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  tone = 'danger',
  onConfirm,
  onCancel,
  children,
  confirmDisabled = false,
}) {
  const titleId = useId();
  return (
    <Modal
      open={open}
      onClose={onCancel}
      labelledBy={titleId}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} disabled={confirmDisabled} data-autofocus>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="modal__body row" style={{ alignItems: 'flex-start', gap: 14 }}>
        <span className={`confirm-icon ${tone === 'danger' ? 'confirm-icon--danger' : ''}`}>
          <AlertTriangle size={18} aria-hidden="true" />
        </span>
        <div className="stack" style={{ flex: 1, gap: 8, minWidth: 0 }}>
          <h2 id={titleId}>{title}</h2>
          {description && <p className="muted">{description}</p>}
          {children}
        </div>
      </div>
    </Modal>
  );
}
