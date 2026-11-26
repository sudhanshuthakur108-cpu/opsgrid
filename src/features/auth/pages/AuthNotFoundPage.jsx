import { Link, useLocation } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { AuthCard, AuthLayout } from '../components/AuthLayout';

/** 404 for signed-out visitors (signed-in users get the in-app 404 inside the shell). */
export default function AuthNotFoundPage() {
  const { pathname } = useLocation();
  return (
    <AuthLayout title="Page not found">
      <AuthCard title="This route isn't on the map" subtitle="Error 404">
        <div className="auth-form">
          <div className="auth-feature-icon" aria-hidden="true">
            <Compass size={20} />
          </div>
          <p className="auth-muted">
            Nothing lives at <code>{pathname}</code>. Check the address, or sign in to open the OPSGRID workspace.
          </p>
          <Link to="/login" className="auth-btn auth-btn--primary">
            <span>Go to sign in</span>
          </Link>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
