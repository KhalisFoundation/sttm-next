import type { TokenAnswer } from './tokens';

export type TokenResult =
  | { status: 'ok'; tokens: TokenAnswer }
  /** The code or refresh token is no longer good: the reader must sign in. */
  | { status: 'ended' }
  /** No usable answer for now: offline, or the SSO is busy or failing. */
  | { status: 'later' };

const TIMEOUT_MS = 15000;

/**
 * Ask the SSO for tokens. Sent as a form with no extra headers, which is what
 * lets the browser send it across origins without asking the SSO first.
 */
export const requestTokens = async (fields: Record<string, string>): Promise<TokenResult> => {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${process.env.SP_API}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields),
      signal: timeout.signal,
    });
    const body = await response.json().catch(() => null);
    if (
      response.status === 200 &&
      typeof body?.access_token === 'string' &&
      typeof body?.refresh_token === 'string' &&
      typeof body?.expires_in === 'number'
    ) {
      return { status: 'ok', tokens: body };
    }
    if (response.status === 400 && body?.error === 'invalid_grant') return { status: 'ended' };
    if (response.status === 400) {
      // eslint-disable-next-line no-console
      console.error(`SSO refused the token request: ${body?.error}`);
    }
    return { status: 'later' };
  } catch {
    return { status: 'later' };
  } finally {
    clearTimeout(timer);
  }
};
