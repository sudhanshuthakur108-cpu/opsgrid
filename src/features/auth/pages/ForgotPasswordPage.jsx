import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, UserRound, UserPlus } from 'lucide-react';
import { AuthCard, AuthLayout } from '../components/AuthLayout';
import { AuthAlert, AuthButton } from '../components/AuthFields';
import { useAuth } from '../hooks/useAuth';

/**
 * Password recovery is intentionally unavailable: OPSGRID has no backend and
 * cannot send email, so this page says so plainly instead of faking a reset.
 */
export default function ForgotPasswordPage() {
  const { loginWithDemo, isLoading, pendingMethod, error } = useAuth();
  return (
    <AuthLayout title="Forgot password">
      <AuthCard
        title="Reset your password"
        subtitle="Password recovery in the OPSGRID demo"
        footer={
          <Link to="/login" className="auth-link auth-link--strong auth-link--icon">
            <ArrowLeft size={14} aria-hidden="true" /> Back to sign in
          </Link>
        }
      >
        <div className="auth-form">
          <div className="auth-feature-icon" aria-hidden="true">
            <KeyRound size={20} />
          </div>
          <AuthAlert tone="info">
            <strong>Password recovery isn&apos;t available in demo mode.</strong> OPSGRID runs entirely in your browser, so it cannot send
            reset emails and no email has been sent.
          </AuthAlert>
          <ul className="auth-options">
            <li>Use the shared demo account to explore the full workspace.</li>
            <li>Or create a new local account — accounts exist only in the browser where they were created.</li>
          </ul>
          {error && <AuthAlert>{error.message}</AuthAlert>}
          <AuthButton type="button" variant="light" icon={UserRound} loading={pendingMethod === 'demo'} loadingText="Opening demo workspace…" disabled={isLoading} onClick={() => loginWithDemo({ remember: false })}>
            Continue with Demo Account
          </AuthButton>
          <Link to="/signup" className="auth-btn auth-btn--ghost">
            <UserPlus size={16} aria-hidden="true" />
            <span>Create a new account</span>
          </Link>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
