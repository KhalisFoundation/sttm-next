import { useSyncExternalStore } from 'react';
import { apiClient } from '@/util/api-client';
import { getQueryParams } from '@/util';
import {
  clearTokens,
  readAccessToken,
  recoverAccessToken,
  subscribeToTokens,
} from '@/util/sso';
import { useQuery } from 'react-query';

// The session couldn't be checked, but nothing says it has ended: the SSO
// can't be reached for a new token right now.
class SessionUncheckedError extends Error {}

export const useGetUser = <D>() => {
  const { token } = getQueryParams();
  // Follows the stored token, so a sign-in that finishes after the page has
  // loaded, or a refresh in another tab, is picked up.
  const storedToken = useSyncExternalStore(subscribeToTokens, readAccessToken, () => null);
  // Prefer the `?token=` from the URL: after a password change the SSO
  // withdraws the stored token and returns the reader with a new one here.
  const userToken = token || storedToken;

  const { data: user, isLoading } = useQuery<D>({
    // The token is part of the key so a new token gets its own check
    // instead of reusing the answer for the previous one.
    queryKey: ['favourite-shabads', 'user', userToken],
    // Authenticate with the same token `enabled` gates on. On an SSO return the
    // token first arrives as a `?token=` query param; Layout.processAuth writes
    // it to localStorage in componentDidMount, but this query can fire first —
    // reading only localStorage would then send an unauthenticated /user call,
    // 401, and (below) wipe the token, so login-driven sync never runs.
    queryFn: async () => {
      // `enabled` keeps this from running without a token.
      if (!userToken) throw new Error('No session to verify');
      const askFor = (accessToken: string) =>
        apiClient(`${process.env.SP_API}/user`, { token: accessToken });
      const user = await askFor(userToken);
      if (user) return user;
      // apiClient resolves to undefined on any failure: a rejected token
      // (401), or SSO being down, when /user redirects to the SSO and the
      // browser blocks that cross-origin redirect. A token that has run out
      // or been withdrawn is replaced with the refresh token, once.
      const recovery = await recoverAccessToken(userToken);
      if (recovery.status === 'token') {
        const again = await askFor(recovery.accessToken);
        if (again) return again;
      }
      if (recovery.status === 'later') {
        throw new SessionUncheckedError('Could not reach the SSO to check the session');
      }
      // Otherwise the session can't be verified, so fail and sign out below.
      throw new Error('Could not verify the session');
    },
    // One retry for a network blip, then the reader carries on signed out
    // rather than with a session nothing can use.
    retry: 1,
    onError: (e: unknown) => {
      // eslint-disable-next-line no-console
      console.log('Error: ' + (e instanceof Error ? e.message : String(e)));
      // A sign-in with a refresh token survives the SSO being out of reach:
      // the reader did nothing wrong, and the next visit checks again.
      if (e instanceof SessionUncheckedError) return;
      // Only sign out if the stored token is the one that failed. A check for
      // an older, withdrawn token can fail after Layout.processAuth has already
      // saved the new one, and that must not be deleted.
      if (readAccessToken() === userToken) clearTokens();
    },
    enabled: !!userToken,
  });

  return { user, isLoading };
};
