import {
  ACCESS_KEY,
  REFRESH_KEY,
  answer,
  mockFetch,
  newTokens,
  sentFields,
  signedIn,
  storedRefreshToken,
} from '@/util/test-fixtures/sso';

const realFetch = global.fetch;

// Each test gets its own copy: the module remembers a running refresh and how
// long to wait after a failed one.
const load = async () => {
  jest.resetModules();
  return import('../refresh');
};

describe('refreshTokens', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    window.localStorage.clear();
    process.env.SP_API = 'https://sso.test';
    fetchMock = mockFetch();
  });

  afterEach(() => {
    global.fetch = realFetch;
    Reflect.deleteProperty(navigator, 'locks');
  });

  it('swaps the refresh token for a new access token and a new refresh token', async () => {
    signedIn('old');
    fetchMock.mockResolvedValue(newTokens('new'));
    const { refreshTokens } = await load();

    await expect(refreshTokens()).resolves.toBe('refreshed');

    expect(fetchMock.mock.calls[0][0]).toBe('https://sso.test/token');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(sentFields(fetchMock)).toEqual({
      grant_type: 'refresh_token',
      refresh_token: 'refresh-old',
    });
    expect(window.localStorage.getItem(ACCESS_KEY)).toBe('access-new');
    expect(storedRefreshToken()).toBe('refresh-new');
  });

  it('notes when the new access token runs out', async () => {
    signedIn('old');
    fetchMock.mockResolvedValue(newTokens('new'));
    const { refreshTokens } = await load();
    const before = Date.now();

    await refreshTokens();

    const { expiresAt } = JSON.parse(window.localStorage.getItem(REFRESH_KEY) as string);
    expect(expiresAt).toBeGreaterThanOrEqual(before + 604800 * 1000);
    expect(expiresAt).toBeLessThanOrEqual(Date.now() + 604800 * 1000);
  });

  it('signs the reader out when the SSO says the sign-in has ended', async () => {
    signedIn('old');
    fetchMock.mockResolvedValue(answer(400, { error: 'invalid_grant' }));
    const { refreshTokens } = await load();

    await expect(refreshTokens()).resolves.toBe('ended');

    expect(window.localStorage.getItem(ACCESS_KEY)).toBeNull();
    expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull();
  });

  it.each([
    ['the reader is offline', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the SSO is failing', () => Promise.resolve(answer(503, {}))],
    ['the SSO is busy', () => Promise.resolve(answer(429, {}))],
    ['the request was wrong', () => Promise.resolve(answer(400, { error: 'invalid_request' }))],
  ])('keeps the reader signed in when %s', async (_name, respond) => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    signedIn('old');
    fetchMock.mockImplementation(respond);
    const { refreshTokens } = await load();

    await expect(refreshTokens()).resolves.toBe('later');

    expect(window.localStorage.getItem(ACCESS_KEY)).toBe('access-old');
    expect(storedRefreshToken()).toBe('refresh-old');
  });

  it('does not ask the SSO again straight after a refresh that could not be done', async () => {
    signedIn('old');
    fetchMock.mockResolvedValue(answer(503, {}));
    const { refreshTokens } = await load();

    await refreshTokens();
    await expect(refreshTokens()).resolves.toBe('later');

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('spends the refresh token once when several requests need a new token at once', async () => {
    signedIn('old');
    fetchMock.mockResolvedValue(newTokens('new'));
    const { refreshTokens } = await load();

    const outcomes = await Promise.all([refreshTokens(), refreshTokens(), refreshTokens()]);

    expect(outcomes).toEqual(['refreshed', 'refreshed', 'refreshed']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses the tokens another tab got while this one waited its turn', async () => {
    signedIn('old');
    // The other tab holds the lock, refreshes, and only then lets this tab in.
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: {
        request: async (_name: string, task: () => Promise<unknown>) => {
          signedIn('from-other-tab');
          return task();
        },
      },
    });
    const { refreshTokens } = await load();

    await expect(refreshTokens()).resolves.toBe('refreshed');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(storedRefreshToken()).toBe('refresh-from-other-tab');
  });

  it('does nothing for a sign-in that has no refresh token', async () => {
    window.localStorage.setItem(ACCESS_KEY, 'token-from-before');
    const { refreshTokens } = await load();

    await expect(refreshTokens()).resolves.toBe('none');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(ACCESS_KEY)).toBe('token-from-before');
  });
});
