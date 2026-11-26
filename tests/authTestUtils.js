import { AUTH_STORAGE_VERSION, DEMO_USER, SESSION_KEY, createAuthService, initialsOf } from '../src/features/auth/services/authService';

/** Minimal Web Storage implementation for isolated tests. */
export function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
    dump: () => Object.fromEntries(map),
    get size() {
      return map.size;
    },
  };
}

/** A persisted demo session document, as the service would write it. */
export function demoSessionDoc({ remember = true, startedAt = new Date().toISOString(), expiresAt } = {}) {
  return JSON.stringify({
    version: AUTH_STORAGE_VERSION,
    user: { ...DEMO_USER, initials: initialsOf(DEMO_USER.name) },
    session: {
      method: 'demo',
      persistence: remember ? 'local' : 'session',
      startedAt,
      expiresAt: expiresAt ?? (remember ? new Date(Date.now() + 86400000).toISOString() : null),
    },
  });
}

/** Auth service with in-memory storage and no latency; optionally already signed in. */
export function createTestAuth({ signedIn = false, latency = 0, local = memoryStorage(), session = memoryStorage() } = {}) {
  if (signedIn) local.setItem(SESSION_KEY, demoSessionDoc());
  return { service: createAuthService({ local, session, latency }), local, session };
}
