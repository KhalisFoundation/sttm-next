import { webcrypto } from 'crypto';
import { TextEncoder } from 'util';
import {
  ACCESS_KEY,
  REFRESH_KEY,
  answer,
  mockFetch,
  newTokens,
  signedIn,
} from '@/util/test-fixtures/sso';

const mockGoTo = jest.fn();
jest.mock('@/util/sso/navigate', () => ({ goTo: (url: string) => mockGoTo(url) }));

const realFetch = global.fetch;
const realCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

const load = async () => {
  jest.resetModules();
  return import('../auth');
};

/** Where the reader was sent, once any refresh before it has finished. */
const sentTo = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(mockGoTo).toHaveBeenCalledTimes(1);
  return mockGoTo.mock.calls[0][0] as string;
};

describe('auth', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    mockGoTo.mockReset();
    window.localStorage.clear();
    window.sessionStorage.clear();
    process.env.SP_API = 'https://sso.test';
    fetchMock = mockFetch();
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: webcrypto });
    Object.assign(globalThis, { TextEncoder });
  });

  afterEach(() => {
    global.fetch = realFetch;
    if (realCrypto) Object.defineProperty(globalThis, 'crypto', realCrypto);
    window.history.pushState({}, '', '/');
  });

  describe('loginWithSso', () => {
    it('sends the reader to the SSO sign-in that returns a one-time code', async () => {
      const { loginWithSso } = await load();

      await loginWithSso('http://localhost:8080/explain/5');

      const url = new URL(await sentTo());
      expect(`${url.origin}${url.pathname}`).toBe('https://sso.test/login/sso');
      expect(url.searchParams.get('redirect_url')).toBe('http://localhost:8080/explain/5');
      expect(url.searchParams.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    });
  });

  describe('logout', () => {
    it('signs out of the SSO with the access token and forgets both tokens', async () => {
      signedIn('old');
      const { logout } = await load();

      logout();

      expect(await sentTo()).toBe(
        'https://sso.test/logout/all?token=access-old' +
          '&redirect_url=http%3A%2F%2Flocalhost%3A8080%2F%3Flogout%3Dsuccess',
      );
      expect(window.localStorage.getItem(ACCESS_KEY)).toBeNull();
      expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('gets a new access token first when the stored one has run out', async () => {
      signedIn('old', -1000);
      fetchMock.mockResolvedValue(newTokens('new'));
      const { logout } = await load();

      logout();

      expect(await sentTo()).toContain('/logout/all?token=access-new&');
      expect(window.localStorage.getItem(ACCESS_KEY)).toBeNull();
      expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull();
    });

    it('skips the SSO when the sign-in had already ended', async () => {
      signedIn('old', -1000);
      fetchMock.mockResolvedValue(answer(400, { error: 'invalid_grant' }));
      const { logout } = await load();

      logout();

      expect(await sentTo()).toBe('/?logout=success');
    });
  });

  describe('hasSessionToken', () => {
    it('counts a reader returning from the SSO with a code as signed in', async () => {
      const { signInUrl } = await import('@/util/sso');
      await signInUrl('http://localhost:8080/explain/5');
      window.history.pushState({}, '', '/explain/5?code=one-time-code');
      const { hasSessionToken } = await load();

      expect(hasSessionToken()).toBe(true);
    });

    it('does not count a "code" no sign-in here asked for', async () => {
      window.history.pushState({}, '', '/explain/5?code=not-ours');
      const { hasSessionToken } = await load();

      expect(hasSessionToken()).toBe(false);
    });
  });
});
