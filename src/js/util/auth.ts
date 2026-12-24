import {
  clearTokens,
  readAccessToken,
  readRefreshSession,
  refreshTokens,
  signInPending,
  signInUrl,
} from '@/util/sso';
import { goTo } from '@/util/sso/navigate';

// Where the SSO service sends the browser back once it has torn the session
// down. `logout=success` is what Layout's processAuth watches for.
export const LOGOUT_RETURN_PATH = '/?logout=success';

// Forget the tokens here, then have the SSO end the session everywhere.
const signOut = () => {
  const token = readAccessToken();
  clearTokens();

  if (!token) {
    // Nothing to tear down server-side — skip the round-trip.
    goTo(LOGOUT_RETURN_PATH);
    return;
  }

  const redirectUrl = `${window.location.origin}${LOGOUT_RETURN_PATH}`;
  goTo(
    `${process.env.SP_API}/logout/all?token=${encodeURIComponent(token)}` +
      `&redirect_url=${encodeURIComponent(redirectUrl)}`,
  );
};

/**
 * Log out of this app *and* the SSO service.
 *
 * Dropping the local token alone only signed the user out of this browser — the
 * session at SP_API stayed alive, so the next "Login" click was silently
 * re-authenticated and the old token stayed valid until it expired on its own.
 * `/logout/all` invalidates it server-side, along with every refresh token the
 * reader had, then redirects back to `redirect_url`.
 *
 * The local tokens are removed *before* navigating so this browser ends up
 * signed out even if the round-trip never completes (offline, SP down, tab
 * closed).
 */
export const logout = () => {
  const session = readRefreshSession();
  // `/logout/all` refuses an access token that has run out, so get a new one
  // first.
  if (session && session.expiresAt <= Date.now()) {
    void refreshTokens().finally(signOut);
    return;
  }
  signOut();
};

/**
 * Whether this page load is signed in, read synchronously: a session token in
 * localStorage, the `?token=` the SSO callback carries before Layout persists
 * it, or a `?code=` still being swapped for tokens. The same signal useGetUser
 * keys on, but available from first paint and outside React — so a feature can
 * be gated before the async /user fetch resolves.
 */
export const hasSessionToken = (): boolean => {
  try {
    if (typeof window === 'undefined') return false;
    const queryToken = new URLSearchParams(window.location.search).get('token');
    return !!(readAccessToken() || queryToken || signInPending());
  } catch {
    return false;
  }
};

/**
 * Send the browser to the SSO login, returning to `redirectUrl` (the current
 * page by default) once signed in.
 */
export const loginWithSso = async (redirectUrl: string = window.location.href) => {
  goTo(await signInUrl(redirectUrl));
};
