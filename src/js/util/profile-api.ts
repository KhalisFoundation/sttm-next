import { LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN } from '@/constants';
import { readLocalStorage } from '@/util/localstorage';

// Profile lives in the khalis-user-store service (separate from the SP_API SSO
// user). Avatar upload is multipart; retrieval returns the avatar as a data
// URL so it drops straight into the avatar button's `imageSrc`.
// Strip any trailing slash so `${BASE}/profile` can't become `//profile` — a
// double slash makes Vercel 308-redirect, which the browser blocks on CORS
// preflight (surfaces as a misleading "CORS error").
const BASE = (process.env.KHALIS_USER_STORE_API || 'http://localhost:3500').replace(/\/+$/, '');

export interface Profile {
  id: string;
  email: string;
  name: string | null;
  /** Avatar as a `data:<mime>;base64,...` URL, or null. */
  avatar: string | null;
  avatarUpdatedAt: string | null;
}

function authHeaders(): Record<string, string> {
  const token = readLocalStorage(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchProfile(): Promise<Profile> {
  const res = await fetch(`${BASE}/profile`, { headers: { ...authHeaders() } });
  if (!res.ok) {
    throw new Error(`Failed to load profile (${res.status})`);
  }
  return res.json();
}

/** Update editable profile fields (currently the display name). */
export async function updateProfile(patch: { name?: string }): Promise<Profile> {
  const res = await fetch(`${BASE}/profile`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    throw new Error(`Failed to update profile (${res.status})`);
  }
  return res.json();
}

/** Upload / replace the avatar. `blob` should already be downscaled JPEG. */
export async function uploadAvatar(blob: Blob): Promise<Profile> {
  const form = new FormData();
  form.append('file', blob, 'avatar.jpg');
  const res = await fetch(`${BASE}/profile/avatar`, {
    method: 'POST',
    headers: { ...authHeaders() },
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Failed to upload avatar (${res.status})`);
  }
  return res.json();
}

export async function deleteAvatar(): Promise<void> {
  const res = await fetch(`${BASE}/profile/avatar`, {
    method: 'DELETE',
    headers: { ...authHeaders() },
  });
  if (!res.ok && res.status !== 204) {
    throw new Error(`Failed to remove avatar (${res.status})`);
  }
}
