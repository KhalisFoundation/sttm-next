import { useQuery, useQueryClient } from 'react-query';

import { LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN } from '@/constants';
import {
  fetchNotifications,
  markNotificationsRead,
  NotificationView,
} from '@/util/notifications-api';
import { readLocalStorage } from '@/util/localstorage';

export type { NotificationView };

const QUERY_KEY = ['khalis-notifications'];

// Header notifications: the global feed + per-user read state, both served by
// the khalis-user-store (so read state is remembered across devices, not just
// on this one). Sorting is done server-side (newest-first).
export function useNotifications() {
  const queryClient = useQueryClient();
  const hasToken = readLocalStorage(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN) !== null;

  const { data } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchNotifications,
    enabled: hasToken,
    staleTime: 5 * 60 * 1000,
  });

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  // Mark everything read (what opening the dropdown does), then refresh.
  const markAllRead = async () => {
    await markNotificationsRead();
    await queryClient.invalidateQueries(QUERY_KEY);
  };

  return { notifications, unreadCount, markAllRead };
}
