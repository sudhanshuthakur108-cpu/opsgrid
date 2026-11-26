import { normaliseEmail, validateLogin, validateSignup } from './authValidation';

/**
 * Frontend-only demo authentication adapter.
 *
 * ┌──────────────────────────────────────────────────────────────────────┐
 * │ NOT PRODUCTION SECURITY. Everything here runs in the browser and is   │
 * │ stored in Web Storage, which the user can read and modify. It exists  │
 * │ so the app has realistic sign-in flows without a backend. Swap this   │
 * │ adapter for real API calls; the AuthProvider/useAuth API stays.       │
 * └──────────────────────────────────────────────────────────────────────┘
 *
 * What is stored
 *  - Session (`opsgrid:auth:session`): versioned, non-sensitive user profile
 *    + session metadata. No passwords, no tokens. Remember me → localStorage,
 *    otherwise sessionStorage (cleared when the browser session ends).
 *  - Local accounts (`opsgrid:auth:accounts`): accounts created via Sign up on
 *    this device. Passwords are never stored — only a salted PBKDF2-SHA256
 *    hash (a weaker salted fallback is used where WebCrypto is unavailable,
 *    e.g. non-HTTPS LAN URLs).
 */

export const SESSION_KEY = 'opsgrid:auth:session';
export const ACCOUNTS_KEY = 'opsgrid:auth:accounts';
export const AUTH_STORAGE_VERSION = 1;
export const REMEMBER_DAYS = 30;
const DAY = 86400000;
const PBKDF2_ITERATIONS = 100000;

export const DEMO_USER = Object.freeze({
  id: 'usr_demo_alex',
  name: 'Alex Morgan',
  email: 'alex@opsgrid.demo',
  role: 'Operations Administrator',
  accountType: 'demo',
});

export class AuthError extends Error {
  constructor(message, code, fields) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.fields = fields;
  }
}

/* ---------------------------------------------------------------- */
/* Helpers                                                          */
/* ---------------------------------------------------------------- */

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;

const safeStorage = (getter) => {
  try {
    return getter();
  } catch {
    return null; // Storage access can throw (privacy modes, sandboxed iframes).
  }
};

const toB64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));

function randomBytes(n) {
  const bytes = new Uint8Array(n);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < n; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  return bytes;
}

async function hashPassword(password, saltB64, alg) {
  const subtle = globalThis.crypto?.subtle;
  if (alg === 'pbkdf2-sha256' && subtle) {
    const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
    const key = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, key, 256);
    return toB64(bits);
  }
  // Fallback for insecure contexts: iterated, salted FNV-1a. Demo only.
  let h = 2166136261;
  const input = `${saltB64}:${password}`;
  for (let round = 0; round < 5000; round += 1) {
    for (let i = 0; i < input.length; i += 1) {
      h ^= input.charCodeAt(i) + round;
      h = Math.imul(h, 16777619) >>> 0;
    }
  }
  return h.toString(16);
}

/** Constant-time string comparison. */
const safeEqual = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export const initialsOf = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || '?';

/** The profile shape that is safe to keep in storage and in state. */
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, accountType: u.accountType, initials: initialsOf(u.name) });

function isValidSessionDoc(doc) {
  if (!isObj(doc) || doc.version !== AUTH_STORAGE_VERSION) return false;
  const { user, session } = doc;
  if (!isObj(user) || !isStr(user.id) || !isStr(user.name) || !isStr(user.email) || !isStr(user.role)) return false;
  if (!['demo', 'local'].includes(user.accountType)) return false;
  if (!isObj(session) || !['password', 'demo', 'signup'].includes(session.method)) return false;
  if (!['local', 'session'].includes(session.persistence) || !isStr(session.startedAt)) return false;
  return true;
}

/* ---------------------------------------------------------------- */
/* Factory                                                          */
/* ---------------------------------------------------------------- */

/**
 * @param {object} options
 * @param {Storage} [options.local]    persistent storage (remember me + accounts)
 * @param {Storage} [options.session]  session-scoped storage
 * @param {number}  [options.latency]  simulated network latency in ms
 * @param {() => Date} [options.now]
 */
export function createAuthService({ local, session, latency = 650, now = () => new Date() } = {}) {
  const store = () => local ?? safeStorage(() => window.localStorage);
  const sessionStore = () => session ?? safeStorage(() => window.sessionStorage);
  const wait = () => (latency > 0 ? new Promise((r) => setTimeout(r, latency)) : Promise.resolve());

  function readAccounts() {
    const raw = safeStorage(() => store()?.getItem(ACCOUNTS_KEY));
    if (!raw) return [];
    try {
      const doc = JSON.parse(raw);
      if (!isObj(doc) || doc.version !== AUTH_STORAGE_VERSION || !Array.isArray(doc.accounts)) return [];
      return doc.accounts.filter((a) => isObj(a) && isStr(a.id) && isStr(a.email) && isObj(a.credential));
    } catch {
      return [];
    }
  }

  function writeAccounts(accounts) {
    const s = store();
    if (!s) throw new AuthError('Browser storage is unavailable, so accounts cannot be saved on this device.', 'storage');
    try {
      s.setItem(ACCOUNTS_KEY, JSON.stringify({ version: AUTH_STORAGE_VERSION, accounts }));
    } catch {
      throw new AuthError('Browser storage is full or blocked, so the account could not be saved.', 'storage');
    }
  }

  function clearSession() {
    safeStorage(() => store()?.removeItem(SESSION_KEY));
    safeStorage(() => sessionStore()?.removeItem(SESSION_KEY));
  }

  function startSession(user, { method, remember }) {
    const started = now();
    const persistence = remember ? 'local' : 'session';
    const doc = {
      version: AUTH_STORAGE_VERSION,
      user: publicUser(user),
      session: {
        method,
        persistence,
        startedAt: started.toISOString(),
        expiresAt: remember ? new Date(started.getTime() + REMEMBER_DAYS * DAY).toISOString() : null,
      },
    };
    clearSession(); // Never leave a stale session in the other storage.
    const target = remember ? store() : sessionStore();
    try {
      target?.setItem(SESSION_KEY, JSON.stringify(doc));
    } catch {
      // Storage unavailable: the session still works for this page view.
    }
    return { user: doc.user, session: doc.session };
  }

  return {
    /**
     * Read the persisted session. Returns { user, session } or null. Malformed,
     * outdated or expired data is removed rather than trusted.
     */
    restoreSession() {
      for (const s of [store(), sessionStore()]) {
        const raw = safeStorage(() => s?.getItem(SESSION_KEY));
        if (!raw) continue;
        let doc;
        try {
          doc = JSON.parse(raw);
        } catch {
          safeStorage(() => s.removeItem(SESSION_KEY));
          continue;
        }
        if (!isValidSessionDoc(doc)) {
          safeStorage(() => s.removeItem(SESSION_KEY));
          continue;
        }
        if (doc.session.expiresAt && new Date(doc.session.expiresAt).getTime() <= now().getTime()) {
          safeStorage(() => s.removeItem(SESSION_KEY));
          continue;
        }
        return { user: { ...doc.user, initials: initialsOf(doc.user.name) }, session: doc.session };
      }
      return null;
    },

    async login({ email, password, remember = false }) {
      await wait();
      const errors = validateLogin({ email, password });
      if (Object.keys(errors).length) throw new AuthError('Check the highlighted fields.', 'validation', errors);
      const normalized = normaliseEmail(email);
      if (normalized === DEMO_USER.email) {
        throw new AuthError('The demo account has no password. Use “Continue with Demo Account” instead.', 'demo_account');
      }
      const account = readAccounts().find((a) => a.email === normalized);
      const credential = account?.credential;
      const hash = credential ? await hashPassword(password, credential.salt, credential.alg) : null;
      if (!account || !hash || !safeEqual(hash, credential.hash)) {
        // Generic message: don't reveal whether the email exists.
        throw new AuthError('Incorrect email or password. Accounts exist only in the browser where they were created.', 'invalid_credentials');
      }
      return startSession(account, { method: 'password', remember });
    },

    async signup({ name, email, password, confirmPassword }) {
      await wait();
      const errors = validateSignup({ name, email, password, confirmPassword });
      if (Object.keys(errors).length) throw new AuthError('Check the highlighted fields.', 'validation', errors);
      const normalized = normaliseEmail(email);
      const accounts = readAccounts();
      if (normalized === DEMO_USER.email || accounts.some((a) => a.email === normalized)) {
        throw new AuthError('An account with this email already exists on this device.', 'email_taken', { email: 'This email is already registered on this device.' });
      }
      const alg = globalThis.crypto?.subtle ? 'pbkdf2-sha256' : 'demo-fnv';
      const salt = toB64(randomBytes(16));
      const account = {
        id: `usr_${Array.from(randomBytes(6), (b) => b.toString(16).padStart(2, '0')).join('')}`,
        name: name.trim(),
        email: normalized,
        role: 'Operations Analyst',
        accountType: 'local',
        createdAt: now().toISOString(),
        credential: { alg, salt, hash: await hashPassword(password, salt, alg) },
      };
      writeAccounts([...accounts, account]);
      return startSession(account, { method: 'signup', remember: false });
    },

    async loginWithDemo({ remember = false } = {}) {
      await wait();
      return startSession(DEMO_USER, { method: 'demo', remember });
    },

    async logout() {
      clearSession();
    },

    /** Read-only list of accounts registered on this device (without credentials). */
    listLocalAccounts() {
      return readAccounts().map(({ credential, ...rest }) => rest);
    },
  };
}

/** Default instance used by the app. */
export const authService = createAuthService();
