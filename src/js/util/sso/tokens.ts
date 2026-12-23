// The reader's sign-in, as this browser keeps it. The access token stays under
// the key it always had, so everything that reads it keeps working. The refresh
// token, and when the access token runs out, sit beside it.

import {
  LOCAL_STORAGE_KEY_FOR_SESSION_REFRESH,
  LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN,
} from '@/constants/local-storage-keys';

/** What the SSO's /token answers with. */
export interface TokenAnswer {
  access_token: string;
  refresh_token: string;
  /** Seconds until the access token runs out. */
  expires_in: number;
}

export interface RefreshSession {
  refreshToken: string;
  /** When the access token runs out, in epoch ms. */
  expiresAt: number;
}

const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

const storage = (): Storage | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
};

export const readAccessToken = (): string | null =>
  storage()?.getItem(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN) ?? null;

/** Null for a sign-in that has no refresh token: one from before they existed. */
export const readRefreshSession = (): RefreshSession | null => {
  try {
    const stored = JSON.parse(storage()?.getItem(LOCAL_STORAGE_KEY_FOR_SESSION_REFRESH) ?? 'null');
    return typeof stored?.refreshToken === 'string' && typeof stored?.expiresAt === 'number'
      ? { refreshToken: stored.refreshToken, expiresAt: stored.expiresAt }
      : null;
  } catch {
    return null;
  }
};

export const saveTokens = (answer: TokenAnswer) => {
  const session: RefreshSession = {
    refreshToken: answer.refresh_token,
    expiresAt: Date.now() + answer.expires_in * 1000,
  };
  // The refresh token first: it replaces the one just spent, and losing it
  // would end the sign-in.
  storage()?.setItem(LOCAL_STORAGE_KEY_FOR_SESSION_REFRESH, JSON.stringify(session));
  storage()?.setItem(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN, answer.access_token);
  changed();
};

/**
 * Keep an access token that came on its own, in `?token=`. Any refresh token
 * here belongs to the sign-in it replaces.
 */
export const saveAccessToken = (accessToken: string) => {
  storage()?.removeItem(LOCAL_STORAGE_KEY_FOR_SESSION_REFRESH);
  storage()?.setItem(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN, accessToken);
  changed();
};

export const clearTokens = () => {
  storage()?.removeItem(LOCAL_STORAGE_KEY_FOR_SESSION_REFRESH);
  storage()?.removeItem(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);
  changed();
};

/** Hear about a change to the tokens, made in this tab or another one. */
export const subscribeToTokens = (listener: () => void) => {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN) listener();
  };
  listeners.add(listener);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
};
