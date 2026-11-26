import { Link } from 'react-router-dom';
import { AuthCard, AuthLayout } from '../components/AuthLayout';
import { SignupForm } from '../components/SignupForm';

export default function SignupPage() {
  return (
    <AuthLayout title="Create account">
      <AuthCard
        title="Create your account"
        subtitle="Set up a local demo workspace for OPSGRID"
        footer={
          <>
            Already have an account? <Link to="/login" className="auth-link auth-link--strong">Sign in</Link>
          </>
        }
      >
        <SignupForm />
      </AuthCard>
    </AuthLayout>
  );
}
