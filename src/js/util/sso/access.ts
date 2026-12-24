// The access token, kept working: finished sign-ins, refreshes ahead of time,
// and one more try when a server refuses it.

import { refreshTokens } from './refresh';
import { completeSignIn } from './sign-in';
import { readAccessToken, readRefreshSession } from './tokens';

const REFRESH_WHEN_LEFT_MS = 24 * 60 * 60 * 1000;
// How long a token counts as "just refreshed": one refused in that time is not
// refreshed a second time.
const JUST_REFRESHED_MS = 60 * 1000;

let lastRefreshed: { accessToken: string; at: number } | null = null;

const refresh = async () => {
  const outcome = await refreshTokens();
  const accessToken = readAccessToken();
  if (outcome === 'refreshed' && accessToken) lastRefreshed = { accessToken, at: Date.now() };
  return outcome;
};

/**
 * The access token to send with a request. Waits for a sign-in this page load
 * returned from, and for a new token when the stored one has run out. With
 * less than a day left it starts a refresh, and answers with the token that
 * still works.
 */
export const freshAccessToken = async (): Promise<string | null> => {
  await completeSignIn();
  const session = readRefreshSession();
  if (session) {
    const left = session.expiresAt - Date.now();
    if (left <= 0) await refresh();
    else if (left < REFRESH_WHEN_LEFT_MS) void refresh();
  }
  return readAccessToken();
};

export type Recovery =
  /** Send the request again with this token. */
  | { status: 'token'; accessToken: string }
  /** No new token for now. The sign-in still stands. */
  | { status: 'later' }
  /** No other token to try: the reader has to sign in again. */
  | { status: 'over' };

/**
 * A server refused `refused` though it hasn't run out: it may have been
 * withdrawn. Refresh once and hand back the new token. A token that was itself
 * just refreshed is not refreshed again, as that would repeat the refusal.
 */
export const recoverAccessToken = async (refused: string): Promise<Recovery> => {
  const stored = readAccessToken();
  if (stored && stored !== refused) return { status: 'token', accessToken: stored };
  if (!readRefreshSession()) return { status: 'over' };
  if (
    lastRefreshed?.accessToken === refused &&
    Date.now() - lastRefreshed.at < JUST_REFRESHED_MS
  ) {
    return { status: 'over' };
  }

  const outcome = await refresh();
  const accessToken = readAccessToken();
  if (outcome === 'refreshed' && accessToken && accessToken !== refused) {
    return { status: 'token', accessToken };
  }
  return { status: outcome === 'later' ? 'later' : 'over' };
};

/**
 * `fetch`, signed in: sends the access token, and when the server answers 401
 * gets a new one and sends the request once more.
 */
export const authFetch = async (
  input: string,
  init: RequestInit & { headers?: Record<string, string> } = {},
): Promise<Response> => {
  const token = await freshAccessToken();
  const send = (accessToken: string | null) =>
    fetch(
      input,
      accessToken
        ? { ...init, headers: { ...init.headers, authorization: `Bearer ${accessToken}` } }
        : init,
    );

  const response = await send(token);
  if (response.status !== 401 || !token) return response;
  const recovery = await recoverAccessToken(token);
  return recovery.status === 'token' ? send(recovery.accessToken) : response;
};

/**
 * Keep the sign-in alive while the site is open: refresh when the page loads
 * and each time the reader comes back to the tab. Returns how to stop.
 */
export const keepSignedIn = () => {
  const check = () => {
    if (document.visibilityState === 'visible') void freshAccessToken();
  };
  check();
  document.addEventListener('visibilitychange', check);
  return () => document.removeEventListener('visibilitychange', check);
};
