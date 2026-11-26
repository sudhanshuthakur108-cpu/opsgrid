export function AuthBrand({ compact = false }) {
  return (
    <div className={`auth-brand ${compact ? 'auth-brand--compact' : ''}`}>
      <svg className="auth-brand__mark" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M20 2 L36 11 L36 29 L20 38 L4 29 L4 11 Z" fill="rgba(59,130,246,0.12)" stroke="#3b82f6" strokeWidth="2" strokeLinejoin="round" />
        <rect x="12" y="12" width="7" height="7" rx="1.5" fill="#3b82f6" />
        <rect x="21" y="12" width="7" height="7" rx="1.5" fill="#3b82f6" opacity=".5" />
        <rect x="12" y="21" width="7" height="7" rx="1.5" fill="#3b82f6" opacity=".5" />
        <rect x="21" y="21" width="7" height="7" rx="1.5" fill="#3b82f6" />
      </svg>
      <div className="auth-brand__text">
        <strong>
          OPS<span>GRID</span>
        </strong>
        <span>Logistics Operations Platform</span>
      </div>
    </div>
  );
}
