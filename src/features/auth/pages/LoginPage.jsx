import { Link, useLocation } from 'react-router-dom';
import { AuthCard, AuthLayout } from '../components/AuthLayout';
import { AuthAlert } from '../components/AuthFields';
import { LoginForm } from '../components/LoginForm';
import { useAuth } from '../hooks/useAuth';

export default function LoginPage() {
  const { signedOutReason } = useAuth();
  const location = useLocation();
  const wanted = location.state?.from?.pathname;

  return (
    <AuthLayout title="Sign in">
      <AuthCard
        title="Welcome back"
        subtitle="Sign in to continue to OPSGRID"
        footer={
          <>
            Don&apos;t have an account? <Link to="/signup" className="auth-link auth-link--strong">Create an account</Link>
          </>
        }
      >
        {signedOutReason === 'logout' && <AuthAlert tone="info">You have been signed out.</AuthAlert>}
        {signedOutReason === 'remote' && <AuthAlert tone="info">You were signed out from another tab.</AuthAlert>}
        {!signedOutReason && wanted && wanted !== '/' && <AuthAlert tone="info">Sign in to continue to {wanted}.</AuthAlert>}
        <LoginForm />
      </AuthCard>
    </AuthLayout>
  );
}
