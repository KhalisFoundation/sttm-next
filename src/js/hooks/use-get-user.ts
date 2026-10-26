import { LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN } from '@/constants';
import { apiClient } from '@/util/api-client';
import { getQueryParams } from '@/util';
import { useQuery } from 'react-query';
import { readLocalStorage, removeLocalStorage } from '@/util/localstorage';

export const useGetUser = <D>() => {
  const { token } = getQueryParams();
  const userToken =
    readLocalStorage(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN) || token;

  const { data: user, isLoading } = useQuery<D>({
    // Its own key: it shared 'favourite-shabads', so adding a favourite
    // refetched /user, and an SSO blip then signed the reader out.
    queryKey: ['current-user', userToken],
    // Authenticate with the same token `enabled` gates on. On an SSO return the
    // token first arrives as a `?token=` query param; Layout.processAuth writes
    // it to localStorage in componentDidMount, but this query can fire first —
    // reading only localStorage would then send an unauthenticated /user call,
    // 401, and (below) wipe the token, so login-driven sync never runs. Prefer
    // localStorage, fall back to the query-param token.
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
      removeLocalStorage(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);
    },
    enabled: !!userToken,
  });

  return { user, isLoading };
};
