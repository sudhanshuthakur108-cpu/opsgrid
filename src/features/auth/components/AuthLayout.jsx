import { useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { LoginHero } from './LoginHero';
import { AuthBrand } from './AuthBrand';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

/** Split-screen frame shared by sign in, sign up, forgot password and the public 404. */
export function AuthLayout({ title, children }) {
  useDocumentTitle(title);
  const { clearError } = useAuth();
  // Errors belong to the page that produced them; clear them when leaving it.
  useEffect(() => () => clearError(), [clearError]);
  return (
    <div className="auth">
      <LoginHero />
      <main className="auth__main" id="main">
        <div className="auth__mobile-brand">
          <AuthBrand compact />
        </div>
        {children}
        <p className="auth__demo-note">Demo environment · sign-in runs entirely in this browser.</p>
      </main>
    </div>
  );
}

export function AuthCard({ title, subtitle, children, footer }) {
  return (
    <section className="auth-card" aria-labelledby="auth-card-title">
      <header className="auth-card__header">
        <h1 id="auth-card-title">{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </header>
      {children}
      {footer && <div className="auth-card__switch">{footer}</div>}
      <footer className="auth-card__footer">
        <span>
          <ShieldCheck size={13} aria-hidden="true" /> Your data is protected
        </span>
        <span>© 2026 OPSGRID. All rights reserved.</span>
      </footer>
    </section>
  );
}
