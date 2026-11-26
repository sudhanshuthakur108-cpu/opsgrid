import { forwardRef, useId, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Info, Loader2 } from 'lucide-react';

/** Labelled input with optional leading icon, inline error and password reveal. */
export const AuthInput = forwardRef(function AuthInput(
  { label, icon: Icon, error, hint, type = 'text', reveal = false, rightLabel, id: idProp, ...rest },
  ref,
) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const [visible, setVisible] = useState(false);
  const inputType = reveal ? (visible ? 'text' : 'password') : type;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="auth-field">
      <div className="auth-field__top">
        <label htmlFor={id} className="auth-field__label">
          {label}
        </label>
        {rightLabel}
      </div>
      <div className={`auth-input ${error ? 'auth-input--invalid' : ''} ${Icon ? 'auth-input--icon' : ''} ${reveal ? 'auth-input--reveal' : ''}`}>
        {Icon && <Icon size={16} className="auth-input__icon" aria-hidden="true" />}
        <input ref={ref} id={id} type={inputType} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...rest} />
        {reveal && (
          <button
            type="button"
            className="auth-input__toggle"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            aria-pressed={visible}
          >
            {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          </button>
        )}
      </div>
      {error ? (
        <p className="auth-field__error" id={`${id}-error`}>
          <AlertCircle size={13} aria-hidden="true" /> {error}
        </p>
      ) : hint ? (
        <p className="auth-field__hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export function AuthButton({ variant = 'primary', loading = false, loadingText, icon: Icon, children, ...rest }) {
  return (
    <button className={`auth-btn auth-btn--${variant}`} aria-busy={loading || undefined} {...rest}>
      {loading ? <Loader2 size={16} className="auth-spin" aria-hidden="true" /> : Icon ? <Icon size={16} aria-hidden="true" /> : null}
      <span>{loading ? loadingText ?? children : children}</span>
    </button>
  );
}

export function AuthAlert({ tone = 'danger', children }) {
  const Icon = tone === 'danger' ? AlertCircle : Info;
  return (
    <div className={`auth-alert auth-alert--${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon size={16} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export const AuthDivider = ({ label = 'or' }) => (
  <div className="auth-divider" role="separator" aria-label={label}>
    <span>{label}</span>
  </div>
);
