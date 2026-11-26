import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

/**
 * Guards the application shell. Signed-out visitors go to /login, carrying
 * the page they wanted so they can be returned there after signing in —
 * except after an explicit logout, which should not bounce back.
 */
export function ProtectedRoute() {
  const { isAuthenticated, signedOutReason } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) {
    const state = signedOutReason === 'logout' ? undefined : { from: { pathname: location.pathname, search: location.search } };
    return <Navigate to="/login" replace state={state} />;
  }
  return <Outlet />;
}
