// Client for the public sharing endpoints. These aren't in
// `types.gen.ts` yet — when the next `gen:user-store-types` runs we'll
// swap these for calls through the typed `khalisUserStore` client.

import { LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN } from '@/constants';
import type { Folder } from '@/features/folders/foldersSlice';
import type { PothiItem } from '@/features/pothi/pothiSlice';
import { readLocalStorage } from '@/util/localstorage';

// Strip any trailing slash so `${baseUrl}/public/...` can't produce a `//`
// (a double slash 308-redirects on Vercel, which a preflighted request with an
// Authorization header won't follow).
const baseUrl = (process.env.KHALIS_USER_STORE_API || 'http://localhost:3500').replace(/\/+$/, '');

const readToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return readLocalStorage(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);
};

const authHeader = (): Record<string, string> => {
  const token = readToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// Anonymous public view of a shared MyPothi folder. Shape mirrors the
// server contract: name, items, updatedAt — no owner-side metadata.
export interface PublicPothi {
  name: string;
  items: PothiItem[];
  updatedAt: number;
}

// 404 ("not public anymore" / "never was") → null. Everything else throws
// so the caller can surface a real error. No auth required, but we still
// send the bearer if present so the server can log who fetched.
//
// Folders are keyed by (ownerId, folderId) server-side — folder ids are only
// unique per user — so the share link carries both segments.
export async function fetchPublicPothi(
  ownerId: string,
  folderId: string,
): Promise<PublicPothi | null> {
  const res = await fetch(
    `${baseUrl}/public/folders/${encodeURIComponent(ownerId)}/${encodeURIComponent(folderId)}`,
    {
      method: 'GET',
      headers: { ...authHeader() },
    },
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = Array.isArray(body?.message) ? body.message.join(', ') : body?.message ?? '';
    } catch {
      // swallow — fall through to the status line
    }
    throw new Error(detail || `fetchPublicPothi failed: ${res.status}`);
  }
  const data = (await res.json()) as PublicPothi;
  return data;
}

// Clones a public folder into the caller's MyPothi. Auth required.
// Returns the new folder so the caller can navigate straight to it
// without a follow-up GET; if the server only returns an id the caller
// still gets enough to route. An optional `name` renames the copy at
// save time (the server defaults to the shared folder's name when omitted).
export async function savePublicPothi(
  ownerId: string,
  folderId: string,
  name?: string,
): Promise<Folder> {
  const token = readToken();
  if (!token) {
    throw new Error('You must be signed in to save a shared Pothi.');
  }
  const trimmedName = name?.trim();
  const res = await fetch(
    `${baseUrl}/public/folders/${encodeURIComponent(ownerId)}/${encodeURIComponent(folderId)}/save`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader(),
      },
      body: trimmedName ? JSON.stringify({ name: trimmedName }) : undefined,
    },
  );
  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = Array.isArray(body?.message) ? body.message.join(', ') : body?.message ?? '';
    } catch {
      // swallow
    }
    throw new Error(detail || `savePublicPothi failed: ${res.status}`);
  }
  const data = (await res.json()) as Folder;
  return data;
}
