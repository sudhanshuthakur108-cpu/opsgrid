import { forwardRef } from 'react';

export const Button = forwardRef(function Button(
  { variant = 'secondary', size, icon: Icon, iconRight: IconRight, children, className = '', type = 'button', ...rest },
  ref,
) {
  const cls = ['btn', variant !== 'secondary' && `btn--${variant}`, size && `btn--${size}`, className].filter(Boolean).join(' ');
  return (
    <button ref={ref} type={type} className={cls} {...rest}>
      {Icon && <Icon size={size === 'sm' ? 14 : 15} aria-hidden="true" />}
      {children}
      {IconRight && <IconRight size={14} aria-hidden="true" />}
    </button>
  );
});

/** Icon-only button. `label` is required for accessibility and doubles as the tooltip. */
export const IconButton = forwardRef(function IconButton(
  { icon: Icon, label, variant = 'ghost', size, className = '', badge, type = 'button', ...rest },
  ref,
) {
  const cls = ['btn', 'btn--icon', `btn--${variant}`, size && `btn--${size}`, badge !== undefined && 'icon-btn-badge', className]
    .filter(Boolean)
    .join(' ');
  return (
    <button ref={ref} type={type} className={cls} aria-label={label} title={label} {...rest}>
      <Icon size={size === 'sm' ? 15 : 17} aria-hidden="true" />
      {badge ? <span className="icon-btn-badge__dot">{badge > 99 ? '99+' : badge}</span> : null}
    </button>
  );
});
