import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

/**
 * Authentication state + actions:
 * { isAuthenticated, currentUser, session, isLoading, pendingMethod, error,
 *   signedOutReason, login(), signup(), loginWithDemo(), logout(), clearError() }
 */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
