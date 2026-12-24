// Signing in. The reader is sent to the SSO with a one-time secret's hash
// (PKCE) and comes back with a `?code=`. Only the browser that holds the
// secret can swap that code for tokens.

import { requestTokens } from './token-request';
import { saveTokens } from './tokens';

const PENDING_KEY = 'khalis-sso-sign-in';

interface PendingSignIn {
  verifier: string;
  /** The address the SSO was asked to return to: it must be sent again. */
  redirectUrl: string;
}

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...Array.from(bytes)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const readPending = (): PendingSignIn | null => {
  try {
    const pending = JSON.parse(window.sessionStorage.getItem(PENDING_KEY) ?? 'null');
    return typeof pending?.verifier === 'string' && typeof pending?.redirectUrl === 'string'
      ? pending
      : null;
  } catch {
    return null;
  }
};

/**
 * The query the SSO sent the reader back with. It adds `?token=…` or
 * `?code=…` even when the address already had a query, so the address can
 * come back as `…&source=all?token=…`. That stray `?` is read as `&`.
 */
export const ssoReturnParams = (search: string = window.location.search) =>
  new URLSearchParams(search.replace(/^\?/, '').replace(/\?/g, '&'));

/**
 * The SSO address that signs the reader in and returns them to `redirectUrl`.
 * Where the browser can't hash (a page not served over https), it's the older
 * sign-in, which returns a `?token=` and no refresh token.
 */
export const signInUrl = async (redirectUrl: string): Promise<string> => {
  const url = `${process.env.SP_API}/login/sso?redirect_url=${encodeURIComponent(redirectUrl)}`;
  try {
    const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const pending: PendingSignIn = { verifier, redirectUrl };
    window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    return `${url}&code_challenge=${base64Url(new Uint8Array(hash))}&code_challenge_method=S256`;
  } catch {
    return url;
  }
};

const readReturn = () => {
  if (typeof window === 'undefined') return null;
  const code = ssoReturnParams().get('code');
  const pending = readPending();
  return code && pending ? { code, ...pending } : null;
};

let completing: Promise<void> | null = null;

/** Whether this page load is the return from a sign-in not yet finished. */
export const signInPending = (): boolean => !!completing || !!readReturn();

/**
 * Finish a sign-in this page load returned from: swap the code for tokens and
 * store them. Does nothing when there is none. Safe to call from anywhere that
 * needs the tokens: every caller shares the one swap.
 */
export const completeSignIn = (): Promise<void> => {
  if (completing) return completing;
  const returned = readReturn();
  if (!returned) return Promise.resolve();

  // The code works once, so the secret is spent whatever the answer.
  window.sessionStorage.removeItem(PENDING_KEY);
  completing = requestTokens({
    grant_type: 'authorization_code',
    code: returned.code,
    code_verifier: returned.verifier,
    redirect_url: returned.redirectUrl,
  })
    .then((result) => {
      if (result.status === 'ok') saveTokens(result.tokens);
    })
    .finally(() => {
      completing = null;
    });
  return completing;
};
