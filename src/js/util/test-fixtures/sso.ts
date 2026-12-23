export const ACCESS_KEY = '__khalis_auth_token__';
export const REFRESH_KEY = '__khalis_auth_refresh__';

export const DAY_MS = 24 * 60 * 60 * 1000;

/** A stand-in for what the SSO's /token answers. */
export const answer = (status: number, body: unknown) => ({ status, json: async () => body });

export const newTokens = (name: string) =>
  answer(200, {
    access_token: `access-${name}`,
    token_type: 'Bearer',
    expires_in: 604800,
    refresh_token: `refresh-${name}`,
  });

/** Sign the reader in, with an access token that runs out `leftMs` from now. */
export const signedIn = (name: string, leftMs = 7 * DAY_MS) => {
  window.localStorage.setItem(ACCESS_KEY, `access-${name}`);
  window.localStorage.setItem(
    REFRESH_KEY,
    JSON.stringify({ refreshToken: `refresh-${name}`, expiresAt: Date.now() + leftMs }),
  );
};

export const storedRefreshToken = (): string | undefined =>
  JSON.parse(window.localStorage.getItem(REFRESH_KEY) ?? '{}').refreshToken;

/** The form fields of the nth request to the SSO's /token. */
export const sentFields = (fetchMock: jest.Mock, call = 0): Record<string, string> =>
  Object.fromEntries(fetchMock.mock.calls[call][1].body as URLSearchParams);

export const mockFetch = () => {
  const fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
};
