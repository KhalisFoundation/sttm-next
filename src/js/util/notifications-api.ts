import { authFetch } from '@/util/sso';
import { AppNotification } from '@/features/notifications';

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

export async function fetchNotifications(): Promise<NotificationsResponse> {
  const res = await authFetch(`${BASE}/notifications`);
  if (!res.ok) {
    throw new Error(`Failed to load notifications (${res.status})`);
  }
  return res.json();
}

/** Mark notifications read. Omit `ids` to mark every current one read. */
export async function markNotificationsRead(
  ids?: string[],
): Promise<NotificationsResponse> {
  const res = await authFetch(`${BASE}/notifications/read`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(ids ? { ids } : {}),
  });
  if (!res.ok) {
    throw new Error(`Failed to mark notifications read (${res.status})`);
  }
  return res.json();
}
