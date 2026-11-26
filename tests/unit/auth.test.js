import { describe, expect, it } from 'vitest';
import { AUTH_ACTIONS as A, authReducer, initialAuthState } from '../../src/features/auth/context/AuthReducer';
import { ACCOUNTS_KEY, AUTH_STORAGE_VERSION, DEMO_USER, SESSION_KEY, createAuthService } from '../../src/features/auth/services/authService';
import { passwordStrength, safeRedirectPath, validateLogin, validateSignup } from '../../src/features/auth/services/authValidation';
import { demoSessionDoc, memoryStorage } from '../authTestUtils';

const user = { id: 'u1', name: 'Alex Morgan', email: 'alex@opsgrid.demo', role: 'Ops', accountType: 'demo', initials: 'AM' };
const session = { method: 'demo', persistence: 'local', startedAt: '2026-11-26T10:00:00.000Z', expiresAt: null };

describe('authReducer', () => {
  it('LOGIN_START sets loading and the pending method, clearing errors', () => {
    const s = authReducer({ ...initialAuthState, error: { message: 'x' } }, { type: A.LOGIN_START, payload: { method: 'demo' } });
    expect(s).toMatchObject({ isLoading: true, pendingMethod: 'demo', error: null });
  });

  it('LOGIN_SUCCESS and SIGNUP_SUCCESS authenticate the user', () => {
    for (const type of [A.LOGIN_SUCCESS, A.SIGNUP_SUCCESS]) {
      const s = authReducer({ ...initialAuthState, isLoading: true }, { type, payload: { user, session } });
      expect(s).toMatchObject({ isAuthenticated: true, currentUser: user, session, isLoading: false, pendingMethod: null });
    }
  });

  it('LOGIN_FAILURE stores the error and stays signed out', () => {
    const s = authReducer({ ...initialAuthState, isLoading: true }, { type: A.LOGIN_FAILURE, payload: { message: 'Bad', code: 'invalid_credentials' } });
    expect(s).toMatchObject({ isAuthenticated: false, isLoading: false, error: { code: 'invalid_credentials' } });
  });

  it('LOGOUT resets state and records why', () => {
    const signedIn = authReducer(initialAuthState, { type: A.LOGIN_SUCCESS, payload: { user, session } });
    const s = authReducer(signedIn, { type: A.LOGOUT, payload: { reason: 'logout' } });
    expect(s).toMatchObject({ isAuthenticated: false, currentUser: null, session: null, signedOutReason: 'logout' });
  });

  it('RESTORE_SESSION restores a session or just marks restoration complete', () => {
    expect(authReducer(initialAuthState, { type: A.RESTORE_SESSION, payload: { user, session } })).toMatchObject({ isAuthenticated: true, restored: true });
    expect(authReducer(initialAuthState, { type: A.RESTORE_SESSION, payload: null })).toMatchObject({ isAuthenticated: false, restored: true });
  });

  it('CLEAR_ERROR clears errors and is a no-op otherwise', () => {
    const withError = { ...initialAuthState, error: { message: 'x' } };
    expect(authReducer(withError, { type: A.CLEAR_ERROR }).error).toBeNull();
    expect(authReducer(initialAuthState, { type: A.CLEAR_ERROR })).toBe(initialAuthState);
  });
});

describe('auth validation', () => {
  it('validates login fields', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({ email: expect.any(String), password: expect.any(String) });
    expect(validateLogin({ email: 'not-an-email', password: 'x' }).email).toMatch(/valid email/);
    expect(validateLogin({ email: 'a@b.co', password: 'x' })).toEqual({});
  });

  it('validates signup: required, email format, length, composition and confirmation', () => {
    const e = validateSignup({ name: '', email: 'bad', password: 'short', confirmPassword: 'other' });
    expect(e).toMatchObject({ name: expect.any(String), email: expect.stringMatching(/valid email/), password: expect.stringMatching(/at least 8/) });
    expect(validateSignup({ name: 'Jo Lee', email: 'jo@x.io', password: 'longenough', confirmPassword: 'longenough' }).password).toMatch(/letter and one number/);
    expect(validateSignup({ name: 'Jo Lee', email: 'jo@x.io', password: 'Secure123', confirmPassword: 'Secure124' }).confirmPassword).toBe('Passwords do not match.');
    expect(validateSignup({ name: 'Jo Lee', email: 'jo@x.io', password: 'Secure123', confirmPassword: 'Secure123' })).toEqual({});
    expect(passwordStrength('Secure!2345xyz')).toBe(4);
  });

  it('only allows in-app redirect targets', () => {
    expect(safeRedirectPath({ pathname: '/analytics', search: '?range=7d' })).toBe('/analytics?range=7d');
    expect(safeRedirectPath('//evil.example')).toBe('/dashboard');
    expect(safeRedirectPath('https://evil.example')).toBe('/dashboard');
    expect(safeRedirectPath('/login')).toBe('/dashboard');
    expect(safeRedirectPath(undefined)).toBe('/dashboard');
  });
});

describe('authService', () => {
  const setup = (opts = {}) => {
    const local = memoryStorage();
    const session = memoryStorage();
    return { local, session, service: createAuthService({ local, session, latency: 0, ...opts }) };
  };

  it('demo login authenticates without credentials and respects remember me', async () => {
    const a = setup();
    const remembered = await a.service.loginWithDemo({ remember: true });
    expect(remembered.user).toMatchObject({ email: DEMO_USER.email, name: 'Alex Morgan', role: 'Operations Administrator', initials: 'AM' });
    expect(remembered.session).toMatchObject({ method: 'demo', persistence: 'local' });
    expect(a.local.getItem(SESSION_KEY)).toBeTruthy();
    expect(a.session.getItem(SESSION_KEY)).toBeNull();

    const b = setup();
    await b.service.loginWithDemo({ remember: false });
    expect(b.local.getItem(SESSION_KEY)).toBeNull();
    expect(JSON.parse(b.session.getItem(SESSION_KEY))).toMatchObject({ version: AUTH_STORAGE_VERSION, session: { persistence: 'session', expiresAt: null } });
  });

  it('restores valid sessions and safely discards malformed, outdated or expired ones', () => {
    const ok = setup();
    ok.local.setItem(SESSION_KEY, demoSessionDoc());
    expect(ok.service.restoreSession().user.email).toBe(DEMO_USER.email);

    for (const bad of ['{nope', JSON.stringify({ version: 99 }), JSON.stringify({ version: 1, user: { id: 'x' } }), demoSessionDoc({ expiresAt: '2020-01-01T00:00:00.000Z' })]) {
      const s = setup();
      s.local.setItem(SESSION_KEY, bad);
      expect(s.service.restoreSession()).toBeNull();
      expect(s.local.getItem(SESSION_KEY)).toBeNull(); // cleaned up
    }

    const sessionOnly = setup();
    sessionOnly.session.setItem(SESSION_KEY, demoSessionDoc({ remember: false }));
    expect(sessionOnly.service.restoreSession().session.persistence).toBe('session');
  });

  it('signs up, stores no plaintext password, and can sign in again', async () => {
    const a = setup();
    const res = await a.service.signup({ name: 'Jordan Lee', email: 'Jordan@Acme.io', password: 'Secure123', confirmPassword: 'Secure123' });
    expect(res.user).toMatchObject({ name: 'Jordan Lee', email: 'jordan@acme.io', accountType: 'local' });
    expect(res.session.method).toBe('signup');

    const everything = JSON.stringify({ ...a.local.dump(), ...a.session.dump() });
    expect(everything).not.toContain('Secure123');
    const stored = JSON.parse(a.local.getItem(ACCOUNTS_KEY)).accounts[0];
    expect(stored.credential).toMatchObject({ alg: 'pbkdf2-sha256', salt: expect.any(String), hash: expect.any(String) });
    expect(JSON.parse(a.session.getItem(SESSION_KEY)).user.credential).toBeUndefined(); // session holds profile only

    await a.service.logout();
    const again = await a.service.login({ email: 'jordan@acme.io', password: 'Secure123', remember: true });
    expect(again.user.id).toBe(res.user.id);
    expect(again.session.persistence).toBe('local');
  });

  it('rejects invalid logins with a generic message', async () => {
    const a = setup();
    await a.service.signup({ name: 'Jordan Lee', email: 'jordan@acme.io', password: 'Secure123', confirmPassword: 'Secure123' });
    await expect(a.service.login({ email: 'jordan@acme.io', password: 'Wrong999' })).rejects.toMatchObject({ code: 'invalid_credentials' });
    await expect(a.service.login({ email: 'nobody@acme.io', password: 'Secure123' })).rejects.toMatchObject({ code: 'invalid_credentials' });
    await expect(a.service.login({ email: 'bad', password: '' })).rejects.toMatchObject({ code: 'validation', fields: { email: expect.any(String), password: expect.any(String) } });
    await expect(a.service.login({ email: DEMO_USER.email, password: 'anything1' })).rejects.toMatchObject({ code: 'demo_account' });
  });

  it('rejects signup validation errors, mismatched passwords and duplicate emails', async () => {
    const a = setup();
    await expect(a.service.signup({ name: 'J', email: 'x', password: 'a', confirmPassword: 'b' })).rejects.toMatchObject({ code: 'validation' });
    await expect(a.service.signup({ name: 'Jo Lee', email: 'jo@x.io', password: 'Secure123', confirmPassword: 'Secure999' })).rejects.toMatchObject({
      code: 'validation',
      fields: { confirmPassword: 'Passwords do not match.' },
    });
    await a.service.signup({ name: 'Jo Lee', email: 'jo@x.io', password: 'Secure123', confirmPassword: 'Secure123' });
    await expect(a.service.signup({ name: 'Jo Again', email: 'JO@x.io', password: 'Secure123', confirmPassword: 'Secure123' })).rejects.toMatchObject({ code: 'email_taken' });
  });

  it('logout clears the session from both storages', async () => {
    const a = setup();
    await a.service.loginWithDemo({ remember: true });
    a.session.setItem(SESSION_KEY, demoSessionDoc({ remember: false }));
    await a.service.logout();
    expect(a.local.getItem(SESSION_KEY)).toBeNull();
    expect(a.session.getItem(SESSION_KEY)).toBeNull();
    expect(a.service.restoreSession()).toBeNull();
  });
});
