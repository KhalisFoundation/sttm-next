import React from 'react';
import { QueryClient, QueryClientProvider } from 'react-query';
import { renderHook, waitFor } from '@testing-library/react';

const mockApiClient = jest.fn();
jest.mock('@/util/api-client', () => ({
  apiClient: (...args: unknown[]) => mockApiClient(...args),
}));

import { useGetUser } from '../use-get-user';

const TOKEN_KEY = '__khalis_auth_token__';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })}>
    {children}
  </QueryClientProvider>
);

describe('useGetUser', () => {
  beforeEach(() => {
    mockApiClient.mockReset();
    window.localStorage.clear();
    window.localStorage.setItem(TOKEN_KEY, 'test-token');
  });

  it('returns the signed-in user and keeps the session', async () => {
    mockApiClient.mockResolvedValue({ email: 'reader@example.com' });
    const { result } = renderHook(() => useGetUser<{ email: string }>(), { wrapper });
    await waitFor(() => expect(result.current.user).toEqual({ email: 'reader@example.com' }));
    expect(window.localStorage.getItem(TOKEN_KEY)).toBe('test-token');
  });

  // apiClient resolves to undefined when the request fails, e.g. SSO down.
  it('signs the reader out when the session cannot be verified', async () => {
    mockApiClient.mockResolvedValue(undefined);
    const { result } = renderHook(() => useGetUser(), { wrapper });
    await waitFor(() => expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull());
    expect(result.current.user).toBeUndefined();
    expect(result.current.isLoading).toBe(false);
    // Tried twice: the first attempt and one retry.
    expect(mockApiClient).toHaveBeenCalledTimes(2);
  });

  it('does not ask for the user without a session', () => {
    window.localStorage.removeItem(TOKEN_KEY);
    renderHook(() => useGetUser(), { wrapper });
    expect(mockApiClient).not.toHaveBeenCalled();
  });

  describe('after changing the password on the SSO', () => {
    // The SSO withdraws the old token and sends the reader back with a new one
    // in `?token=`. Only the new token is accepted from then on.
    const OLD = 'old-withdrawn-token';
    const NEW = 'new-token-from-sso';

    beforeEach(() => {
      window.localStorage.setItem(TOKEN_KEY, OLD);
      mockApiClient.mockImplementation(async (_url: string, opts: { token: string }) =>
        opts.token === NEW ? { email: 'reader@example.com' } : undefined
      );
    });

    afterEach(() => {
      window.history.pushState({}, '', '/');
    });

    it('keeps the reader signed in with the new token', async () => {
      window.history.pushState({}, '', `/?token=${NEW}`);
      const { result } = renderHook(() => useGetUser<{ email: string }>(), { wrapper });
      // Layout.processAuth saves the URL token to localStorage on mount.
      window.localStorage.setItem(TOKEN_KEY, NEW);

      await waitFor(() => expect(result.current.user).toEqual({ email: 'reader@example.com' }));
      expect(window.localStorage.getItem(TOKEN_KEY)).toBe(NEW);
      expect(mockApiClient).toHaveBeenCalledWith(expect.any(String), { token: NEW });
      expect(mockApiClient).not.toHaveBeenCalledWith(expect.any(String), { token: OLD });
    });

    it('checks the user again when a new token arrives after one was already checked', async () => {
      window.localStorage.setItem(TOKEN_KEY, NEW);
      window.history.pushState({}, '', '/');
      const { result, rerender } = renderHook(() => useGetUser<{ email: string }>(), { wrapper });
      await waitFor(() => expect(result.current.user).toEqual({ email: 'reader@example.com' }));

      const NEWER = 'newer-token';
      mockApiClient.mockImplementation(async (_url: string, opts: { token: string }) =>
        opts.token === NEWER ? { email: 'other@example.com' } : undefined
      );
      window.localStorage.setItem(TOKEN_KEY, NEWER);
      rerender();

      await waitFor(() => expect(result.current.user).toEqual({ email: 'other@example.com' }));
      expect(window.localStorage.getItem(TOKEN_KEY)).toBe(NEWER);
    });

    it('does not remove a newer saved token when an older token fails its check', async () => {
      // The old token's check is still running when the new token is saved
      // (the page re-renders), then it fails.
      let finishOldCheck: () => void = () => {};
      const gate = new Promise<void>((resolve) => { finishOldCheck = resolve; });
      mockApiClient.mockImplementation(async (_url: string, opts: { token: string }) => {
        if (opts.token === NEW) return { email: 'reader@example.com' };
        await gate;
        return undefined;
      });
      const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
      const stableWrapper = ({ children }: { children: React.ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      );
      const { result, rerender } = renderHook(() => useGetUser<{ email: string }>(), {
        wrapper: stableWrapper,
      });
      await waitFor(() => expect(mockApiClient).toHaveBeenCalled());
      window.localStorage.setItem(TOKEN_KEY, NEW);
      rerender();
      finishOldCheck();

      await waitFor(() => expect(result.current.user).toEqual({ email: 'reader@example.com' }));
      // Let the old token's failure (and its retry) land.
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(window.localStorage.getItem(TOKEN_KEY)).toBe(NEW);
    });
  });
});
