import { Suspense } from 'react';
import { BrowserRouter, MemoryRouter, useRoutes } from 'react-router-dom';
import { OpsProvider } from '../context/OpsProvider';
import { AuthProvider } from '../features/auth/context/AuthContext';
import { authService as defaultAuthService } from '../features/auth/services/authService';
import { ToastProvider } from '../components/ui/Toast';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { AppearanceController, AuthSessionSync, LiveModeController } from './controllers';
import { routes } from './routes';

// OPSGRID has no loaders/actions (all data lives in Context state), so the
// component router is sufficient — a data router would add nothing.
const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };

function AppRoutes() {
  return useRoutes(routes);
}

const RouteFallback = () => <div className="route-fallback" aria-busy="true" aria-label="Loading" />;

/**
 * Application root. Tests pass `initialEntries` (memory router),
 * `initialState`, `persist={false}` and an `authService` with in-memory storage.
 */
export function App({ initialEntries, initialState, persist = true, storage, authService = defaultAuthService }) {
  const Router = initialEntries ? MemoryRouter : BrowserRouter;
  const routerProps = initialEntries ? { initialEntries } : {};
  return (
    <ErrorBoundary title="OPSGRID failed to start">
      <AuthProvider service={authService}>
        <OpsProvider initialState={initialState} persist={persist} storage={storage}>
          <ToastProvider>
            <AppearanceController />
            <LiveModeController />
            <AuthSessionSync />
            <Router future={ROUTER_FUTURE} {...routerProps}>
              <Suspense fallback={<RouteFallback />}>
                <AppRoutes />
              </Suspense>
            </Router>
          </ToastProvider>
        </OpsProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
