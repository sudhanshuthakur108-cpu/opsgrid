import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { safeRedirectPath } from '../services/authValidation';

/**
 * Wraps sign-in / sign-up. Once authenticated — on load or right after a
 * successful sign-in — the visitor is sent to the page they originally
 * requested (validated as an in-app path) or the dashboard. This is the
 * single place post-login redirects happen.
 */
export function PublicRoute() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (isAuthenticated) return <Navigate to={safeRedirectPath(location.state?.from)} replace />;
  return <Outlet />;
}
