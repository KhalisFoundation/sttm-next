import { LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN } from '@/constants';
import { AppNotification } from '@/features/notifications';
import { readLocalStorage } from '@/util/localstorage';

// Notifications feed + per-user read tracking live in the khalis-user-store.
// Strip any trailing slash so `${BASE}/notifications` can't become a double
// slash — that makes Vercel 308-redirect, which the browser blocks on CORS
// preflight (surfaces as a misleading "CORS error").
const BASE = (process.env.KHALIS_USER_STORE_API || 'http://localhost:3500').replace(/\/+$/, '');

export interface NotificationView extends AppNotification {
  read: boolean;
}

export interface NotificationsResponse {
  notifications: NotificationView[];
  unreadCount: number;
}

function authHeaders(): Record<string, string> {
  const token = readLocalStorage(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchNotifications(): Promise<NotificationsResponse> {
  const res = await fetch(`${BASE}/notifications`, {
    headers: { ...authHeaders() },
  });
  if (!res.ok) {
    throw new Error(`Failed to load notifications (${res.status})`);
  }
  return res.json();
}

/** Mark notifications read. Omit `ids` to mark every current one read. */
export async function markNotificationsRead(
  ids?: string[],
): Promise<NotificationsResponse> {
  const res = await fetch(`${BASE}/notifications/read`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(ids ? { ids } : {}),
  });
  if (!res.ok) {
    throw new Error(`Failed to mark notifications read (${res.status})`);
  }
  return res.json();
}
