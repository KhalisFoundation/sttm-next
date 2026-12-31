// The Khalis AI thread as kept in localStorage: settled turns only, stamped
// with the login state they belong to.

import { hasSessionToken } from '@/util/auth';
import { toShabadExplanation } from '@/util/explain-api';
import type { ConversationTurn, KhalisAiStatus } from '@/util/khalis-ai-turn-types';

const CONVERSATION_STORAGE_KEY = 'khalis-ai:conversation';
// The login state ('in'/'out') the persisted thread belongs to. An anonymous
// visitor's thread and a logged-in user's thread must never mix, so on hydration
// a stored thread whose stamp no longer matches the current login is cleared
// instead of restored (see loadStoredTurns' caller). Both login and logout
// redirect through SSO (a full reload), so this hydration-time check is what
// catches them.
export const CONVERSATION_AUTH_KEY = 'khalis-ai:conversation-auth';

// Synchronous snapshot of whether this page load is authenticated — the same
// signal useGetUser keys on (a token in localStorage, or the ?token= the SSO
// callback carries before Layout persists it). Deliberately NOT derived from
// the resolved `user`, so it's stable from first paint and unaffected by the
// async /user fetch.
export function currentAuthStamp(): 'in' | 'out' {
  return hasSessionToken() ? 'in' : 'out';
}

// A turn is worth persisting only once it reaches a terminal state — a
// half-streamed 'loading' turn would show a stuck typing bubble on reload, and
// 'rate_limited' is a transient server notice, not a saved answer.
export function isTerminalStatus(status: KhalisAiStatus): boolean {
  return (
    status === 'answered' ||
    status === 'no_match' ||
    status === 'refused' ||
    status === 'error'
  );
}

export function loadStoredTurns(): ConversationTurn[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(CONVERSATION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ConversationTurn[];
    if (!Array.isArray(parsed)) return [];
    // Keep only turns that reached a terminal state before the page unloaded —
    // a half-streamed 'loading' turn would show a stuck typing bubble on reload.
    // Normalize the array/map fields a thread stored before they existed won't
    // have: the UI reads them directly (e.g. groundedVerseIds.map,
    // relatedShabadIds.filter), so a missing field would crash the answer card.
    return parsed
      .filter((t) => t && typeof t.id === 'string' && isTerminalStatus(t.status))
      .map((t) => ({
        ...t,
        thinking: Array.isArray(t.thinking) ? t.thinking : [],
        groundedVerseIds: Array.isArray(t.groundedVerseIds) ? t.groundedVerseIds : [],
        relatedShabadIds: Array.isArray(t.relatedShabadIds) ? t.relatedShabadIds : [],
        relatedVerseIds: t.relatedVerseIds ?? {},
        ...(t.explanation ? { explanation: toShabadExplanation(t.explanation) } : {}),
      }))
      // An explanation saved under the old schema (summary / verses /
      // key_takeaways) normalises to nothing the preview can show, so that
      // turn is dropped rather than restored.
      .filter((t) => !t.explanation || t.explanation.teaching || t.explanation.passages.length);
  } catch {
    return [];
  }
}

export function persistTurns(turns: ConversationTurn[]): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(CONVERSATION_STORAGE_KEY, JSON.stringify(turns));
    // Stamp the login state this thread belongs to so the next load can tell a
    // reload apart from a login/logout (both of which reload the page).
    window.localStorage.setItem(CONVERSATION_AUTH_KEY, currentAuthStamp());
  } catch {
    // Ignore storage failures (private mode / quota).
  }
}
