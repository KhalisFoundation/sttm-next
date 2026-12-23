import { requestTokens } from './token-request';
import { clearTokens, readRefreshSession, saveTokens } from './tokens';

export type RefreshOutcome =
  /** New tokens are stored. */
  | 'refreshed'
  /** The sign-in is over and the tokens are gone. */
  | 'ended'
  /** Couldn't be done for now. The stored tokens are untouched. */
  | 'later'
  /** There is no refresh token to use. */
  | 'none';

const LOCK = 'khalis-sso-refresh';
const FIRST_WAIT_MS = 30 * 1000;
const LONGEST_WAIT_MS = 10 * 60 * 1000;

let refreshing: Promise<RefreshOutcome> | null = null;
// After a refresh that couldn't be done, when to try again, and how long the
// wait was. Each failure doubles it.
let notBefore = 0;
let wait = 0;

// A refresh token works once. Two tabs spending the same one reads as theft
// and ends the sign-in, so tabs take turns.
const oneTabAtATime = <T>(task: () => Promise<T>): Promise<T> =>
  typeof navigator !== 'undefined' && navigator.locks
    ? (navigator.locks.request(LOCK, task) as Promise<T>)
    : task();

const refresh = async (before: string): Promise<RefreshOutcome> => {
  const stored = readRefreshSession();
  if (!stored) return 'ended';
  // Another tab refreshed while this one waited its turn.
  if (stored.refreshToken !== before) return 'refreshed';

  const result = await requestTokens({
    grant_type: 'refresh_token',
    refresh_token: stored.refreshToken,
  });
  if (result.status === 'ok') {
    saveTokens(result.tokens);
    wait = 0;
    return 'refreshed';
  }
  if (result.status === 'ended') {
    clearTokens();
    return 'ended';
  }
  wait = Math.min(wait ? wait * 2 : FIRST_WAIT_MS, LONGEST_WAIT_MS);
  notBefore = Date.now() + wait;
  return 'later';
};

/**
 * Swap the refresh token for new tokens. Everyone who asks while one refresh
 * is running shares it.
 */
export const refreshTokens = (): Promise<RefreshOutcome> => {
  if (refreshing) return refreshing;
  const before = readRefreshSession()?.refreshToken;
  if (!before) return Promise.resolve('none');
  if (Date.now() < notBefore) return Promise.resolve('later');

  refreshing = oneTabAtATime(() => refresh(before))
    .catch((): RefreshOutcome => 'later')
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};
