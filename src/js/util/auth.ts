import { LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN } from '@/constants';
import { readLocalStorage, removeLocalStorage } from './localstorage';

// Where the SSO service sends the browser back once it has torn the session
// down. `logout=success` is what Layout's processAuth watches for.
export const LOGOUT_RETURN_PATH = '/?logout=success';

/**
 * Log out of this app *and* the SSO service.
 *
 * Dropping the local token alone only signed the user out of this browser — the
 * session at SP_API stayed alive, so the next "Login" click was silently
 * re-authenticated and the old token stayed valid until it expired on its own.
 * `/logout/all` invalidates it server-side, then redirects back to
 * `redirect_url`.
 *
 * The local token is removed *before* navigating so this browser ends up signed
 * out even if the round-trip never completes (offline, SP down, tab closed).
 */
export const logout = () => {
  const token = readLocalStorage(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);
  removeLocalStorage(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);

  if (!token) {
    // Nothing to tear down server-side — skip the round-trip.
    window.location.href = LOGOUT_RETURN_PATH;
    return;
  }

  const redirectUrl = `${window.location.origin}${LOGOUT_RETURN_PATH}`;
  window.location.href =
    `${process.env.SP_API}/logout/all?token=${encodeURIComponent(token)}` +
    `&redirect_url=${encodeURIComponent(redirectUrl)}`;
};

/**
 * Whether this page load is signed in, read synchronously: a session token in
 * localStorage, or the `?token=` the SSO callback carries before Layout
 * persists it. The same signal useGetUser keys on, but available from first
 * paint and outside React — so a feature can be gated before the async /user
 * fetch resolves.
 */
export const hasSessionToken = (): boolean => {
  try {
    if (typeof window === 'undefined') return false;
    const stored = window.localStorage.getItem(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);
    const queryToken = new URLSearchParams(window.location.search).get('token');
    return !!(stored || queryToken);
  } catch {
    return false;
  }
};

/**
 * Send the browser to the SSO login, returning to `redirectUrl` (the current
 * page by default) once signed in.
 */
export const loginWithSso = (redirectUrl: string = window.location.href) => {
  window.location.href = `${process.env.SP_API}/login/sso?redirect_url=${encodeURIComponent(
    redirectUrl,
  )}`;
};
