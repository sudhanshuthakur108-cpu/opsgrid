/**
 * Pure validation shared by the auth forms and the auth service, so the UI
 * and the service always enforce identical rules.
 */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PASSWORD_MIN = 8;

const text = (v) => (typeof v === 'string' ? v.trim() : '');

export function validateLogin({ email, password }) {
  const errors = {};
  if (!text(email)) errors.email = 'Enter your work email.';
  else if (!EMAIL_RE.test(text(email))) errors.email = 'Enter a valid email address, e.g. name@company.com.';
  if (!password) errors.password = 'Enter your password.';
  return errors;
}

export function validateSignup({ name, email, password, confirmPassword }) {
  const errors = {};
  const n = text(name);
  if (!n) errors.name = 'Enter your full name.';
  else if (n.length < 2) errors.name = 'Name must be at least 2 characters.';
  else if (n.length > 60) errors.name = 'Keep your name under 60 characters.';

  if (!text(email)) errors.email = 'Enter your work email.';
  else if (!EMAIL_RE.test(text(email))) errors.email = 'Enter a valid email address, e.g. name@company.com.';

  if (!password) errors.password = 'Create a password.';
  else if (password.length < PASSWORD_MIN) errors.password = `Password must be at least ${PASSWORD_MIN} characters.`;
  else if (password.length > 128) errors.password = 'Password must be 128 characters or fewer.';
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = 'Use at least one letter and one number.';

  if (!confirmPassword) errors.confirmPassword = 'Confirm your password.';
  else if (password && confirmPassword !== password) errors.confirmPassword = 'Passwords do not match.';
  return errors;
}

/** 0–4 strength score for the signup meter (guidance only, not a security control). */
export function passwordStrength(password = '') {
  if (!password) return 0;
  let score = 0;
  if (password.length >= PASSWORD_MIN) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

export const normaliseEmail = (email) => text(email).toLowerCase();

/** Only allow same-app paths as post-login destinations (prevents open redirects). */
export function safeRedirectPath(from) {
  const path = typeof from === 'string' ? from : from ? `${from.pathname ?? ''}${from.search ?? ''}` : '';
  if (!path.startsWith('/') || path.startsWith('//')) return '/dashboard';
  if (/^\/(login|signup|forgot-password)(\/|\?|$)/.test(path)) return '/dashboard';
  return path === '/' ? '/dashboard' : path;
}
