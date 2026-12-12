import { LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN } from '@/constants';
import { apiClient } from '@/util/api-client';
import { getQueryParams } from '@/util';
import { useQuery } from 'react-query';

export const useGetUser = <D>() => {
  const { token } = getQueryParams();
  // Prefer the `?token=` from the URL: after a password change the SSO
  // withdraws the stored token and returns the reader with a new one here.
  const userToken =
    token || window.localStorage.getItem(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);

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
      const user = await apiClient(`${process.env.SP_API}/user`, {
        token: userToken,
      });
      // apiClient resolves to undefined on any failure: a rejected token
      // (401), or SSO being down, when /user redirects to the SSO and the
      // browser blocks that cross-origin redirect. Either way the session
      // can't be verified, so fail and sign out below.
      if (!user) throw new Error('Could not verify the session');
      return user;
    },
    // One retry for a network blip, then the reader carries on signed out
    // rather than with a session nothing can use.
    retry: 1,
    onError: (e: unknown) => {
      // eslint-disable-next-line no-console
      console.log('Error: ' + (e instanceof Error ? e.message : String(e)));
      // Only sign out if the stored token is the one that failed. A check for
      // an older, withdrawn token can fail after Layout.processAuth has already
      // saved the new one, and that must not be deleted.
      if (localStorage.getItem(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN) === userToken) {
        localStorage.removeItem(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);
      }
    },
    enabled: !!userToken,
  });

  return { user, isLoading };
};
