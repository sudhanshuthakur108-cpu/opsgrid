/**
 * ID helpers.
 *
 * Reducers must stay pure, so they never call these random helpers directly.
 * Action creators generate a `nonce` once per action and reducers derive every
 * entity id they need from it with `deriveId` — replaying the same action
 * always yields the same ids.
 */

let counter = 0;

export function createNonce() {
  counter = (counter + 1) % 1679616; // 36^4
  const time = Date.now().toString(36).toUpperCase();
  const rand = Math.floor(Math.random() * 1679616).toString(36).toUpperCase().padStart(4, '0');
  return `${time}${counter.toString(36).toUpperCase().padStart(4, '0')}${rand}`;
}

/** Deterministic id from an action nonce. */
export const deriveId = (prefix, nonce, index = 0) => `${prefix}-${nonce}${index ? `-${index}` : ''}`;

/** Tracking numbers: "OG" + 10 digits. */
export function createTrackingNumber(randomFn = Math.random) {
  let digits = '';
  for (let i = 0; i < 10; i += 1) digits += Math.floor(randomFn() * 10);
  return `OG${digits}`;
}

export const padId = (prefix, n, width = 4) => `${prefix}-${String(n).padStart(width, '0')}`;
