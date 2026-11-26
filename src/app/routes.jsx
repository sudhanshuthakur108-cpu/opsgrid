import { lazy } from 'react';
import { Navigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ProtectedRoute } from '../features/auth/routes/ProtectedRoute';
import { PublicRoute } from '../features/auth/routes/PublicRoute';
import { useAuth } from '../features/auth/hooks/useAuth';

// Route-level code splitting: each module loads on demand behind a skeleton.
const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage'));
const ShipmentsPage = lazy(() => import('../features/shipments/ShipmentsPage'));
const ShipmentDetailPage = lazy(() => import('../features/shipments/ShipmentDetailPage'));
const TrackingPage = lazy(() => import('../features/tracking/TrackingPage'));
const ExceptionsPage = lazy(() => import('../features/exceptions/ExceptionsPage'));
const AnalyticsPage = lazy(() => import('../features/analytics/AnalyticsPage'));
const CarriersPage = lazy(() => import('../features/carriers/CarriersPage'));
const ActivityPage = lazy(() => import('../features/activity/ActivityPage'));
const SettingsPage = lazy(() => import('../features/settings/SettingsPage'));
const ProfilePage = lazy(() => import('../features/profile/ProfilePage'));
const NotFoundPage = lazy(() => import('../features/NotFoundPage'));
const LoginPage = lazy(() => import('../features/auth/pages/LoginPage'));
const SignupPage = lazy(() => import('../features/auth/pages/SignupPage'));
const ForgotPasswordPage = lazy(() => import('../features/auth/pages/ForgotPasswordPage'));
const AuthNotFoundPage = lazy(() => import('../features/auth/pages/AuthNotFoundPage'));

/** Unknown URLs: in-app 404 for signed-in users, public 404 otherwise. */
function CatchAllRoute() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? (
    <AppShell>
      <NotFoundPage />
    </AppShell>
  ) : (
    <AuthNotFoundPage />
  );
}

/**
 * Route table
 *  - Public (signed-out only): /login, /signup, /forgot-password
 *  - Protected (signed-in only): / and every workspace module, inside AppShell
 *  - Everything else: CatchAllRoute (404)
 */
export const routes = [
  {
    element: <PublicRoute />,
    children: [
      { path: 'login', element: <LoginPage /> },
      { path: 'signup', element: <SignupPage /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: '/',
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          { path: 'dashboard', element: <DashboardPage /> },
          { path: 'shipments', element: <ShipmentsPage /> },
          { path: 'shipments/:id', element: <ShipmentDetailPage /> },
          { path: 'tracking', element: <TrackingPage /> },
          { path: 'exceptions', element: <ExceptionsPage /> },
          { path: 'analytics', element: <AnalyticsPage /> },
          { path: 'carriers', element: <CarriersPage /> },
          { path: 'activity', element: <ActivityPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'profile', element: <ProfilePage /> },
        ],
      },
    ],
  },
  { path: '*', element: <CatchAllRoute /> },
];
