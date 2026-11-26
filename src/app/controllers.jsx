import { useEffect } from 'react';
import { useOpsDispatch, useUI } from '../context/hooks';
import { liveTick, setCommandPalette, setLiveMode, updatePreferences } from '../reducers/actions';
import { useResolvedTheme } from '../hooks/useResolvedTheme';
import { useAuth } from '../features/auth/hooks/useAuth';

/**
 * Bridges the auth domain and the operations domain without coupling them:
 *  - the signed-in user becomes the actor on activity records;
 *  - signing out stops simulated live mode and closes the command palette,
 *    so nothing keeps running behind the login screen.
 */
export function AuthSessionSync() {
  const { currentUser } = useAuth();
  const { preferences, live, commandPaletteOpen } = useUI();
  const dispatch = useOpsDispatch();
  const profile = preferences.profile;

  useEffect(() => {
    if (!currentUser) {
      if (live.running) dispatch(setLiveMode(false));
      if (commandPaletteOpen) dispatch(setCommandPalette(false));
      return;
    }
    const { name, email, role } = currentUser;
    if (profile.name !== name || profile.email !== email || profile.role !== role) {
      dispatch(updatePreferences({ profile: { name, email, role } }));
    }
  }, [currentUser, profile, live.running, commandPaletteOpen, dispatch]);

  return null;
}

/**
 * Drives simulated live mode. The interval exists only while live mode is
 * running and is always cleared on stop, interval change or unmount.
 */
export function LiveModeController() {
  const { live, preferences } = useUI();
  const dispatch = useOpsDispatch();
  const interval = Math.max(1500, preferences.live.intervalMs);

  useEffect(() => {
    if (!live.running) return undefined;
    const t = setInterval(() => dispatch(liveTick()), interval);
    return () => clearInterval(t);
  }, [live.running, interval, dispatch]);

  return null;
}

/** Reflects appearance preferences onto <html> so CSS tokens switch. */
export function AppearanceController() {
  const theme = useResolvedTheme();
  const { preferences } = useUI();
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.density = preferences.density;
    root.dataset.reduceMotion = String(Boolean(preferences.reduceMotion));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#090D16' : '#F4F6FA');
  }, [theme, preferences.density, preferences.reduceMotion]);
  return null;
}
