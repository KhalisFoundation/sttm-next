import { LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN } from '@/constants';

/**
 * Forgets everything the app saved in this browser, except the sign-in token:
 * settings, the persisted Redux slices, saved chats and cached explanations.
 * The way out when saved data from an older release keeps breaking a page.
 */
export function clearSavedData(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key !== null && key !== LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN) keys.push(key);
    }
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Storage unavailable: nothing to clear.
  }
  try {
    window.sessionStorage.clear();
  } catch {
    // ignore
  }
}
