import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

/**
 * Transient action feedback ("Shipment created"). Deliberately separate from
 * the persisted Notification Center in global state: toasts are ephemeral UI
 * and never belong in the domain store or undo history.
 */
const ToastContext = createContext(null);
let seq = 0;

function reducer(state, action) {
  switch (action.type) {
    case 'add':
      return [...state, action.toast].slice(-4);
    case 'remove':
      return state.filter((t) => t.id !== action.id);
    default:
      return state;
  }
}

const ICONS = { success: CheckCircle2, warning: AlertTriangle, error: XCircle, info: Info };

function ToastItem({ toast, onDismiss }) {
  useEffect(() => {
    const t = setTimeout(() => onDismiss(toast.id), toast.duration);
    return () => clearTimeout(t);
  }, [toast.id, toast.duration, onDismiss]);
  const Icon = ICONS[toast.tone];
  return (
    <div className={`toast toast--${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden="true" />
      <div className="toast__body">
        <div className="toast__title">{toast.title}</div>
        {toast.message && <div className="toast__msg">{toast.message}</div>}
      </div>
      <button type="button" className="btn btn--ghost btn--icon btn--sm" aria-label="Dismiss" onClick={() => onDismiss(toast.id)}>
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, dispatch] = useReducer(reducer, []);
  const dismiss = useCallback((id) => dispatch({ type: 'remove', id }), []);
  const api = useMemo(() => {
    const push = (tone) => (title, message, duration = 4200) => {
      seq += 1;
      dispatch({ type: 'add', toast: { id: seq, tone, title, message, duration } });
    };
    return { success: push('success'), warning: push('warning'), error: push('error'), info: push('info') };
  }, []);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
