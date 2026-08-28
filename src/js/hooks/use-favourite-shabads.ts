import { useQuery, useMutation, useQueryClient } from 'react-query';
import { LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN } from '@/constants';
import { showToast } from '@/util';
import { clickEvent, trackEvent, ACTIONS } from '@/util/analytics';
import { khalisUserStore } from '@/util/api/khalis-user-store';
import type { components } from '@/util/api/khalis-user-store';

type FavoriteShabad = components['schemas']['FavoriteShabad'];

function getToken() {
  return window.localStorage.getItem(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);
}

const queryKey = () => ['favourite-shabads', getToken()];

function useFavouriteShabads(): FavoriteShabad[] {
  const { data } = useQuery({
    queryKey: queryKey(),
    queryFn: async () => {
      const { data: rows, error, response } = await khalisUserStore.GET('/favorite-shabads');
      if (response.status === 401) {
        throw new Error('Please re-authenticate.');
      }
      if (error) {
        // eslint-disable-next-line no-console
        console.log(error, 'ERROR OBJECT..');
        return [];
      }
      return rows ?? [];
    },
  });

  return data ?? [];
}

interface CreateInput {
  // Exactly one of shabadId / baniId — a shabad or a whole bani (Sundar Gutka).
  shabadId?: number;
  baniId?: number;
  verseId?: number;
  comment?: string;
}

function useCreateFavouriteShabad() {
  const queryClient = useQueryClient();
  return useMutation(
    async (input: CreateInput) => {
      const { data, error } = await khalisUserStore.POST('/favorite-shabads', {
        body: input,
      });
      if (error) throw error;
      return data;
    },
    {
      onMutate: (newFav: CreateInput) => {
        const oldShabads = (queryClient.getQueryData(queryKey()) as FavoriteShabad[]) || [];
        if (oldShabads.length > 0) {
          queryClient.setQueryData(queryKey(), (current: FavoriteShabad[] | undefined) => [
            ...(current || []),
            // Optimistic placeholder; the next invalidation replaces it with the real row.
            { id: -1, userId: '', createdAt: new Date().toISOString(), shabadId: null, baniId: null, verseId: null, ...newFav } as FavoriteShabad,
          ]);
        }
        return { oldShabads };
      },
      onSuccess: (_data, variables) => {
        clickEvent({
          action: ACTIONS.FAVOURITE_ADDED,
          label: variables.baniId != null ? `bani:${variables.baniId}` : `shabad:${variables.shabadId}`,
        });
        showToast('Added to your favourites.', 2500, 'success');
      },
      onError: (err: any, variables, recover) => {
        if (typeof recover === 'function') (recover as () => void)();
        trackEvent(ACTIONS.FAVOURITE_ADD_FAILED, {
          item_type: variables.baniId != null ? 'bani' : 'shabad',
          status: err?.statusCode,
        });
        const message =
          err?.statusCode === 409
            ? 'This shabad is already in your favourites.'
            : "Couldn't save favourite. Please try again.";
        showToast(message, 4000, 'error');
      },
      onSettled: () => {
        queryClient.invalidateQueries('favourite-shabads');
      },
    },
  );
}

function useRemoveFavouriteShabad() {
  const queryClient = useQueryClient();
  return useMutation(
    async (shabadId: number | string) => {
      const { error } = await khalisUserStore.DELETE('/favorite-shabads/{shabadId}', {
        params: { path: { shabadId: Number(shabadId) } },
      });
      if (error) throw error;
    },
    {
      onMutate: (shabadId: number | string) => {
        const oldShabads = (queryClient.getQueryData(queryKey()) as FavoriteShabad[]) || [];
        if (oldShabads.length > 0) {
          queryClient.setQueryData(queryKey(), (current: FavoriteShabad[] | undefined) =>
            (current || []).filter((s) => s.shabadId !== Number(shabadId)),
          );
        }
        return { oldShabads };
      },
      onSuccess: (_data, shabadId) => {
        clickEvent({ action: ACTIONS.FAVOURITE_REMOVED, label: `shabad:${shabadId}` });
        showToast('Shabad removed from your favourites.', 2500, 'success');
      },
      onError: (err: any, _variables, recover) => {
        if (typeof recover === 'function') (recover as () => void)();
        trackEvent(ACTIONS.FAVOURITE_REMOVE_FAILED, { item_type: 'shabad', status: err?.statusCode });
        const message =
          err?.statusCode === 404
            ? 'That shabad is no longer in your favourites.'
            : "Couldn't remove favourite. Please try again.";
        showToast(message, 4000, 'error');
      },
      onSettled: () => {
        queryClient.invalidateQueries(queryKey());
      },
    },
  );
}

function useRemoveFavouriteBani() {
  const queryClient = useQueryClient();
  return useMutation(
    async (baniId: number | string) => {
      const { error } = await khalisUserStore.DELETE('/favorite-shabads/bani/{baniId}', {
        params: { path: { baniId: Number(baniId) } },
      });
      if (error) throw error;
    },
    {
      onMutate: (baniId: number | string) => {
        const oldShabads = (queryClient.getQueryData(queryKey()) as FavoriteShabad[]) || [];
        if (oldShabads.length > 0) {
          queryClient.setQueryData(queryKey(), (current: FavoriteShabad[] | undefined) =>
            (current || []).filter((s) => s.baniId !== Number(baniId)),
          );
        }
        return { oldShabads };
      },
      onSuccess: (_data, baniId) => {
        clickEvent({ action: ACTIONS.FAVOURITE_REMOVED, label: `bani:${baniId}` });
        showToast('Bani removed from your favourites.', 2500, 'success');
      },
      onError: (err: any, _variables, recover) => {
        if (typeof recover === 'function') (recover as () => void)();
        trackEvent(ACTIONS.FAVOURITE_REMOVE_FAILED, { item_type: 'bani', status: err?.statusCode });
        const message =
          err?.statusCode === 404
            ? 'That bani is no longer in your favourites.'
            : "Couldn't remove favourite. Please try again.";
        showToast(message, 4000, 'error');
      },
      onSettled: () => {
        queryClient.invalidateQueries(queryKey());
      },
    },
  );
}

export function useFavourite(shabadId?: number, baniId?: number) {
  const favourites = useFavouriteShabads();
  const isFavourite =
    baniId != null
      ? favourites.some((s) => s.baniId === baniId)
      : shabadId != null
        ? favourites.some((s) => s.shabadId === shabadId)
        : false;
  const addFavourite = useCreateFavouriteShabad();
  const removeFavourite = useRemoveFavouriteShabad();
  const removeFavouriteBani = useRemoveFavouriteBani();

  return { favourites, isFavourite, addFavourite, removeFavourite, removeFavouriteBani };
}
