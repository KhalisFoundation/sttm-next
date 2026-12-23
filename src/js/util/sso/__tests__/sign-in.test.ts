import { webcrypto } from 'crypto';
import { TextEncoder } from 'util';
import {
  ACCESS_KEY,
  REFRESH_KEY,
  answer,
  mockFetch,
  newTokens,
  sentFields,
  storedRefreshToken,
} from '@/util/test-fixtures/sso';

const realFetch = global.fetch;
const realCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

const load = async () => {
  jest.resetModules();
  return import('../sign-in');
};

const sha256Base64Url = async (text: string) =>
  Buffer.from(await webcrypto.subtle.digest('SHA-256', Buffer.from(text))).toString('base64url');

describe('signing in through the SSO', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    process.env.SP_API = 'https://sso.test';
    fetchMock = mockFetch();
    // jsdom has no SubtleCrypto or TextEncoder; browsers on https do.
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: webcrypto });
    Object.assign(globalThis, { TextEncoder });
  });

  afterEach(() => {
    global.fetch = realFetch;
    if (realCrypto) Object.defineProperty(globalThis, 'crypto', realCrypto);
    window.history.pushState({}, '', '/');
  });

  /** Start a sign-in and come back from the SSO with `code`. */
  const signInAndReturn = async (redirectUrl: string, returnedTo: string) => {
    const { signInUrl } = await load();
    const url = new URL(await signInUrl(redirectUrl));
    window.history.pushState({}, '', returnedTo);
    // Coming back is a new page load.
    return { url, ...(await load()) };
  };

  it('sends the reader to the SSO with the hash of a secret only this browser holds', async () => {
    const { signInUrl } = await load();

    const url = new URL(await signInUrl('http://localhost:8080/shabad?id=5'));

    expect(`${url.origin}${url.pathname}`).toBe('https://sso.test/login/sso');
    expect(url.searchParams.get('redirect_url')).toBe('http://localhost:8080/shabad?id=5');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    const { verifier } = JSON.parse(window.sessionStorage.getItem('khalis-sso-sign-in') as string);
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(url.searchParams.get('code_challenge')).toBe(await sha256Base64Url(verifier));
  });

  it('uses a new secret for each sign-in', async () => {
    const { signInUrl } = await load();

    const first = new URL(await signInUrl('http://localhost:8080/'));
    const second = new URL(await signInUrl('http://localhost:8080/'));

    expect(first.searchParams.get('code_challenge')).not.toBe(
      second.searchParams.get('code_challenge'),
    );
  });

  it('falls back to the older sign-in where the browser cannot hash', async () => {
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: {} });
    const { signInUrl } = await load();

    await expect(signInUrl('http://localhost:8080/')).resolves.toBe(
      'https://sso.test/login/sso?redirect_url=http%3A%2F%2Flocalhost%3A8080%2F',
    );
  });

  it('swaps the code the SSO returns for tokens and stores them', async () => {
    fetchMock.mockResolvedValue(newTokens('first'));
    const { url, completeSignIn, signInPending } = await signInAndReturn(
      'http://localhost:8080/shabad?id=5',
      '/shabad?id=5&code=one-time-code',
    );
    const verifier: string = JSON.parse(
      window.sessionStorage.getItem('khalis-sso-sign-in') as string,
    ).verifier;

    expect(signInPending()).toBe(true);
    await completeSignIn();

    expect(fetchMock.mock.calls[0][0]).toBe('https://sso.test/token');
    expect(sentFields(fetchMock)).toEqual({
      grant_type: 'authorization_code',
      code: 'one-time-code',
      code_verifier: verifier,
      redirect_url: 'http://localhost:8080/shabad?id=5',
    });
    expect(url.searchParams.get('code_challenge')).toBe(await sha256Base64Url(verifier));
    expect(window.localStorage.getItem(ACCESS_KEY)).toBe('access-first');
    expect(storedRefreshToken()).toBe('refresh-first');
    expect(signInPending()).toBe(false);
  });

  it('reads the code when the SSO adds it after a second "?"', async () => {
    fetchMock.mockResolvedValue(newTokens('first'));
    const { completeSignIn } = await signInAndReturn(
      'http://localhost:8080/search?q=anand&source=all',
      '/search?q=anand&source=all?code=one-time-code',
    );

    await completeSignIn();

    expect(sentFields(fetchMock).code).toBe('one-time-code');
    expect(window.localStorage.getItem(ACCESS_KEY)).toBe('access-first');
  });

  it('swaps the code once, however many parts of the page ask for the tokens', async () => {
    fetchMock.mockResolvedValue(newTokens('first'));
    const { completeSignIn } = await signInAndReturn('http://localhost:8080/', '/?code=abc');

    await Promise.all([completeSignIn(), completeSignIn()]);
    await completeSignIn();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('leaves the reader signed out when the SSO refuses the code', async () => {
    fetchMock.mockResolvedValue(answer(400, { error: 'invalid_grant' }));
    const { completeSignIn, signInPending } = await signInAndReturn(
      'http://localhost:8080/',
      '/?code=used-or-expired',
    );

    await completeSignIn();

    expect(window.localStorage.getItem(ACCESS_KEY)).toBeNull();
    expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull();
    expect(signInPending()).toBe(false);
  });

  it('ignores a "code" in the address that no sign-in here asked for', async () => {
    window.history.pushState({}, '', '/?code=not-ours');
    const { completeSignIn, signInPending } = await load();

    expect(signInPending()).toBe(false);
    await completeSignIn();

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
