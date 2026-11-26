import { createContext, useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { AUTH_ACTIONS, authReducer, initialAuthState } from './AuthReducer';
import { SESSION_KEY, authService as defaultService } from '../services/authService';

export const AuthContext = createContext(null);
AuthContext.displayName = 'AuthContext';

const toError = (err) => ({
  message: err?.message || 'Something went wrong. Please try again.',
  code: err?.code ?? 'unknown',
  fields: err?.fields ?? null,
});

/**
 * Owns authentication state (useReducer) and exposes it with the auth
 * methods through context. All storage and credential logic lives in the
 * injected `service`, so pages stay presentational and tests can swap it.
 */
export function AuthProvider({ children, service = defaultService }) {
  const serviceRef = useRef(service);
  serviceRef.current = service;

  // Restore synchronously so protected routes never flash the login page on refresh.
  const [state, dispatch] = useReducer(authReducer, undefined, () =>
    authReducer(initialAuthState, { type: AUTH_ACTIONS.RESTORE_SESSION, payload: service.restoreSession() }),
  );

  // Guard against dispatching into an unmounted provider after async work.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async (method, task, successType = AUTH_ACTIONS.LOGIN_SUCCESS) => {
    dispatch({ type: AUTH_ACTIONS.LOGIN_START, payload: { method } });
    try {
      const result = await task(serviceRef.current);
      if (mounted.current) dispatch({ type: successType, payload: result });
      return { ok: true, user: result.user };
    } catch (err) {
      const error = toError(err);
      if (mounted.current) dispatch({ type: AUTH_ACTIONS.LOGIN_FAILURE, payload: error });
      return { ok: false, error };
    }
  }, []);

  const login = useCallback((credentials) => run('password', (s) => s.login(credentials)), [run]);
  const signup = useCallback((details) => run('signup', (s) => s.signup(details), AUTH_ACTIONS.SIGNUP_SUCCESS), [run]);
  const loginWithDemo = useCallback((options) => run('demo', (s) => s.loginWithDemo(options)), [run]);
  const clearError = useCallback(() => dispatch({ type: AUTH_ACTIONS.CLEAR_ERROR }), []);
  const logout = useCallback(async () => {
    await serviceRef.current.logout();
    dispatch({ type: AUTH_ACTIONS.LOGOUT, payload: { reason: 'logout' } });
  }, []);

  // A remembered session removed in another tab (logout there) ends this one too.
  useEffect(() => {
    if (!state.isAuthenticated || state.session?.persistence !== 'local') return undefined;
    const onStorage = (e) => {
      if (e.key === SESSION_KEY && !e.newValue) dispatch({ type: AUTH_ACTIONS.LOGOUT, payload: { reason: 'remote' } });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [state.isAuthenticated, state.session]);

  const value = useMemo(
    () => ({ ...state, login, signup, loginWithDemo, logout, clearError }),
    [state, login, signup, loginWithDemo, logout, clearError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
