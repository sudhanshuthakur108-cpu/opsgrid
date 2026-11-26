import { forwardRef, useId } from 'react';

/** Label + control + hint/error wiring with the right aria attributes. */
export function Field({ label, required, hint, error, children, className = '', id: idProp }) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const describedBy = [hint && !error && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field ${className}`}>
      {label && (
        <label className="field__label" htmlFor={id}>
          <span>
            {label}
            {required && (
              <span className="field__required" aria-hidden="true">
                *
              </span>
            )}
          </span>
        </label>
      )}
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined, 'aria-required': required || undefined })}
      {hint && !error && (
        <span className="field__hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      {error && (
        <span className="field__error" id={`${id}-error`}>
          {error}
        </span>
      )}
    </div>
  );
}

export const TextInput = forwardRef(function TextInput({ label, required, hint, error, className, size, id, ...rest }, ref) {
  return (
    <Field label={label} required={required} hint={hint} error={error} className={className} id={id}>
      {(a11y) => <input ref={ref} className={`input ${size ? `input--${size}` : ''}`} {...a11y} {...rest} />}
    </Field>
  );
});

export function SelectInput({ label, required, hint, error, className, options, placeholder, size, id, ...rest }) {
  return (
    <Field label={label} required={required} hint={hint} error={error} className={className} id={id}>
      {(a11y) => (
        <select className={`select ${size ? `select--${size}` : ''}`} {...a11y} {...rest}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => {
            const opt = typeof o === 'string' ? { value: o, label: o } : o;
            return (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            );
          })}
        </select>
      )}
    </Field>
  );
}

export function TextArea({ label, required, hint, error, className, id, ...rest }) {
  return (
    <Field label={label} required={required} hint={hint} error={error} className={className} id={id}>
      {(a11y) => <textarea className="textarea" {...a11y} {...rest} />}
    </Field>
  );
}

export function Switch({ label, description, checked, onChange, id: idProp }) {
  const autoId = useId();
  const id = idProp ?? autoId;
  return (
    <div className="row row--between" style={{ gap: 16, alignItems: 'center' }}>
      <label htmlFor={id} style={{ cursor: 'pointer' }}>
        <div style={{ fontWeight: 500 }}>{label}</div>
        {description && (
          <div className="subtle" style={{ fontSize: 12 }}>
            {description}
          </div>
        )}
      </label>
      <input id={id} type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </div>
  );
}
