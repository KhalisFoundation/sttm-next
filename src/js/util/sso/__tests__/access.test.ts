import {
  ACCESS_KEY,
  DAY_MS,
  answer,
  mockFetch,
  newTokens,
  signedIn,
  storedRefreshToken,
} from '@/util/test-fixtures/sso';

const realFetch = global.fetch;
const TOKEN_URL = 'https://sso.test/token';
const API = 'https://api.test/favourites';

const load = async () => {
  jest.resetModules();
  return import('../access');
};

/** Let work that nothing is waiting for finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** The access token each request to the API carried, in order. */
const tokensSentToApi = (fetchMock: jest.Mock) =>
  fetchMock.mock.calls
    .filter(([url]) => url === API)
    .map(([, init]) => init?.headers?.authorization ?? null);

describe('authFetch', () => {
  let fetchMock: jest.Mock;
  // What the API answers for each access token, and the SSO for a refresh.
  let api: (token: string | null) => ReturnType<typeof answer>;
  let sso: () => Promise<ReturnType<typeof answer>>;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    process.env.SP_API = 'https://sso.test';
    api = () => answer(200, { ok: true });
    sso = async () => newTokens('new');
    fetchMock = mockFetch();
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === TOKEN_URL) return sso();
      const sent = (init?.headers as Record<string, string> | undefined)?.authorization;
      return api(sent ? sent.replace('Bearer ', '') : null);
    });
  });

  afterEach(() => {
    global.fetch = realFetch;
  });

  it('sends the stored access token', async () => {
    signedIn('old');
    const { authFetch } = await load();

    const response = await authFetch(API, { method: 'POST', body: '{"shabadId":5}' });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', body: '{"shabadId":5}' });
    expect(tokensSentToApi(fetchMock)).toEqual(['Bearer access-old']);
  });

  it('sends no token for a reader who is not signed in', async () => {
    const { authFetch } = await load();

    await authFetch(API);

    expect(tokensSentToApi(fetchMock)).toEqual([null]);
  });

  it('gets a new token first when the stored one has run out', async () => {
    signedIn('old', -1000);
    const { authFetch } = await load();

    await authFetch(API);

    expect(tokensSentToApi(fetchMock)).toEqual(['Bearer access-new']);
    expect(storedRefreshToken()).toBe('refresh-new');
  });

  it('refreshes ahead of time in the last day, without holding the request up', async () => {
    signedIn('old', DAY_MS / 2);
    const { authFetch } = await load();

    await authFetch(API);

    // The old token still works, so the request went out with it.
    expect(tokensSentToApi(fetchMock)).toEqual(['Bearer access-old']);
    await settle();
    expect(window.localStorage.getItem(ACCESS_KEY)).toBe('access-new');
  });

  it('leaves a token with more than a day left alone', async () => {
    signedIn('old', 2 * DAY_MS);
    const { authFetch } = await load();

    await authFetch(API);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(ACCESS_KEY)).toBe('access-old');
  });

  it('refreshes and sends the request again when the server refuses the token', async () => {
    signedIn('old');
    api = (token) => (token === 'access-new' ? answer(200, { ok: true }) : answer(401, {}));
    const { authFetch } = await load();

    const response = await authFetch(API, { method: 'POST', body: '{"shabadId":5}' });

    expect(response.status).toBe(200);
    expect(tokensSentToApi(fetchMock)).toEqual(['Bearer access-old', 'Bearer access-new']);
    // The second try is the same request.
    expect(fetchMock.mock.calls.filter(([url]) => url === API)[1][1]).toMatchObject({
      method: 'POST',
      body: '{"shabadId":5}',
    });
  });

  it('stops after one more try when the new token is refused too', async () => {
    signedIn('old');
    api = () => answer(401, {});
    const { authFetch } = await load();

    const response = await authFetch(API);
    // A later request finds the just-refreshed token refused: no second refresh.
    await authFetch(API);

    expect(response.status).toBe(401);
    expect(fetchMock.mock.calls.filter(([url]) => url === TOKEN_URL)).toHaveLength(1);
  });

  it('hands back the refusal when the sign-in has ended', async () => {
    signedIn('old');
    api = () => answer(401, {});
    sso = async () => answer(400, { error: 'invalid_grant' });
    const { authFetch } = await load();

    const response = await authFetch(API);

    expect(response.status).toBe(401);
    expect(window.localStorage.getItem(ACCESS_KEY)).toBeNull();
  });

  it('keeps the reader signed in when the SSO cannot be reached for a new token', async () => {
    signedIn('old');
    api = () => answer(401, {});
    sso = () => Promise.reject(new TypeError('Failed to fetch'));
    const { authFetch } = await load();

    const response = await authFetch(API);

    expect(response.status).toBe(401);
    expect(window.localStorage.getItem(ACCESS_KEY)).toBe('access-old');
    expect(storedRefreshToken()).toBe('refresh-old');
  });

  it('does not try to refresh a sign-in from before refresh tokens', async () => {
    window.localStorage.setItem(ACCESS_KEY, 'token-from-before');
    api = () => answer(401, {});
    const { authFetch } = await load();

    const response = await authFetch(API);

    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(ACCESS_KEY)).toBe('token-from-before');
  });
});

describe('keepSignedIn', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    window.localStorage.clear();
    process.env.SP_API = 'https://sso.test';
    fetchMock = mockFetch();
    fetchMock.mockResolvedValue(newTokens('new'));
  });

  afterEach(() => {
    global.fetch = realFetch;
  });

  it('refreshes a token that is about to run out when the site opens', async () => {
    signedIn('old', DAY_MS / 2);
    const { keepSignedIn } = await load();

    const stop = keepSignedIn();
    await settle();
    stop();

    expect(window.localStorage.getItem(ACCESS_KEY)).toBe('access-new');
  });

  it('refreshes when the reader comes back to the tab after the token ran out', async () => {
    signedIn('old', 2 * DAY_MS);
    const { keepSignedIn } = await load();
    const stop = keepSignedIn();
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();

    // Days later, the reader comes back to the tab they left open.
    signedIn('old', -1000);
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    stop();

    expect(window.localStorage.getItem(ACCESS_KEY)).toBe('access-new');
  });
});
