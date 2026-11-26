export const AUTH_ACTIONS = Object.freeze({
  LOGIN_START: 'auth/loginStart',
  LOGIN_SUCCESS: 'auth/loginSuccess',
  LOGIN_FAILURE: 'auth/loginFailure',
  SIGNUP_SUCCESS: 'auth/signupSuccess',
  LOGOUT: 'auth/logout',
  RESTORE_SESSION: 'auth/restoreSession',
  CLEAR_ERROR: 'auth/clearError',
});

/**
 * Authentication state.
 *  - pendingMethod: which flow is in flight ('password' | 'demo' | 'signup'),
 *    so only the clicked button shows a spinner.
 *  - error: { message, code, fields? } from the last failed attempt.
 *  - session: non-sensitive metadata { method, persistence, startedAt, expiresAt }.
 *  - signedOutReason: why the user is signed out ('logout' | 'remote'), used
 *    to show a notice and to skip "return to previous page" after a logout.
 */
export const initialAuthState = Object.freeze({
  isAuthenticated: false,
  currentUser: null,
  session: null,
  isLoading: false,
  pendingMethod: null,
  error: null,
  restored: false,
  signedOutReason: null,
});

export function authReducer(state, action) {
  switch (action.type) {
    case AUTH_ACTIONS.LOGIN_START:
      return { ...state, isLoading: true, pendingMethod: action.payload?.method ?? 'password', error: null, signedOutReason: null };

    case AUTH_ACTIONS.LOGIN_SUCCESS:
    case AUTH_ACTIONS.SIGNUP_SUCCESS: {
      const { user, session } = action.payload;
      return { ...state, isAuthenticated: true, currentUser: user, session, isLoading: false, pendingMethod: null, error: null, signedOutReason: null };
    }

    case AUTH_ACTIONS.LOGIN_FAILURE:
      return { ...state, isAuthenticated: false, currentUser: null, session: null, isLoading: false, pendingMethod: null, error: action.payload };

    case AUTH_ACTIONS.LOGOUT:
      return { ...initialAuthState, restored: true, signedOutReason: action.payload?.reason ?? 'logout' };

    case AUTH_ACTIONS.RESTORE_SESSION: {
      const restoredSession = action.payload;
      if (!restoredSession) return { ...state, restored: true };
      return { ...state, isAuthenticated: true, currentUser: restoredSession.user, session: restoredSession.session, restored: true };
    }

    case AUTH_ACTIONS.CLEAR_ERROR:
      return state.error ? { ...state, error: null } : state;

    default:
      return state;
  }
}
