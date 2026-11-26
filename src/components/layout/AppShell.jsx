import { Suspense, useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { CommandPalette } from './CommandPalette';
import { ShortcutsHelp } from './ShortcutsHelp';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { PageSkeleton } from '../ui/Skeleton';
import { usePreferences } from '../../context/hooks';
import { useGlobalShortcuts } from '../../hooks/useGlobalShortcuts';

export function AppShell({ children }) {
  const { sidebarCollapsed } = usePreferences();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  useGlobalShortcuts();

  // Close the mobile drawer on navigation.
  useEffect(() => setDrawerOpen(false), [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setDrawerOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  return (
    <div className="shell" data-collapsed={sidebarCollapsed} data-drawer={drawerOpen ? 'open' : 'closed'}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Sidebar onNavigate={closeDrawer} />
      {drawerOpen && <div className="sidebar-backdrop" onClick={closeDrawer} aria-hidden="true" />}
      <div className="main">
        <Topbar onOpenDrawer={() => setDrawerOpen(true)} />
        <main id="main" className="content" tabIndex={-1}>
          <ErrorBoundary resetKey={location.pathname}>
            <Suspense fallback={<PageSkeleton />}>
              {children ?? <Outlet />}
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      <CommandPalette />
      <ShortcutsHelp />
    </div>
  );
}
