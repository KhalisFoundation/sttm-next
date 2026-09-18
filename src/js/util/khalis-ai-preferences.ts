// The reader's standing choices for Khalis AI — who an answer is written for,
// and who a Shabad explanation is written for — kept in localStorage so they
// hold across the composers (home, search page, side panel) and the explain
// article, and across reloads.
//
// Read at request time by the API clients (see khalis-ai-api's postTurn and
// explain-api's fetchShabadExplanation callers), the way the session token
// is, so the hook and the page needn't thread them through. The React hooks
// below subscribe a control to a value, so every composer on the page shows
// the same choice the moment one of them changes it.

import { useCallback, useSyncExternalStore } from 'react';

import type { SimpleSelectOption } from '@khalisfoundation/sikhi-ui';

// --- Chat persona -----------------------------------------------------------

/**
 * Who a chat answer is written for. Sent as `persona` on a turn; the values
 * are the backend's names for them ('child' is what it calls the kids
 * persona). 'default' is the backend's own default and is not sent.
 */
export type KhalisAiPersona = 'default' | 'new_to_sikhi' | 'child';

export const DEFAULT_KHALIS_AI_PERSONA: KhalisAiPersona = 'default';

export const KHALIS_AI_PERSONA_OPTIONS: { value: KhalisAiPersona; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'new_to_sikhi', label: 'New to Sikhi' },
  { value: 'child', label: 'Kids' },
];

// --- Explain persona ------------------------------------------------------

/** Who a Shabad explanation is written for — the explain endpoint's `mode`. */
export type ExplainMode = 'normal' | 'kids' | 'expert';

export const DEFAULT_EXPLAIN_MODE: ExplainMode = 'normal';

export const EXPLAIN_MODE_OPTIONS: { value: ExplainMode; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'kids', label: 'Kids' },
  { value: 'expert', label: 'Expert' },
];

/**
 * Whose teeka the explanation follows. Only Prof. Sahib Singh's for now — the
 * endpoint has no source parameter yet, so this is shown, not sent — with the
 * others announced as a disabled option so the reader knows more are coming.
 */
export type ExplainSource = 'sahib_singh';

export const DEFAULT_EXPLAIN_SOURCE: ExplainSource = 'sahib_singh';

export const EXPLAIN_SOURCE_OPTIONS: SimpleSelectOption[] = [
  { value: 'sahib_singh', label: 'Prof. Sahib Singh' },
  { value: 'more', label: 'More sources coming soon', disabled: true },
];

// --- Storage ----------------------------------------------------------------

const PERSONA_KEY = 'khalis-ai:persona';
const EXPLAIN_MODE_KEY = 'khalis-ai:explain-mode';

// Fired on `window` after a write so every subscribed control on the page
// re-reads; the native 'storage' event only reaches *other* tabs.
const CHANGE_EVENT = 'khalis-ai:preferences-change';

function readPreference<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const stored = window.localStorage.getItem(key);
    return allowed.includes(stored as T) ? (stored as T) : fallback;
  } catch {
    return fallback;
  }
}

function writePreference(key: string, value: string): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, value);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Ignore storage failures (private mode / quota) — the default applies.
  }
}

const PERSONAS = KHALIS_AI_PERSONA_OPTIONS.map((option) => option.value);
const EXPLAIN_MODES = EXPLAIN_MODE_OPTIONS.map((option) => option.value);

/** The chat persona to ask with. */
export function readKhalisAiPersona(): KhalisAiPersona {
  return readPreference(PERSONA_KEY, PERSONAS, DEFAULT_KHALIS_AI_PERSONA);
}

export function setKhalisAiPersona(persona: KhalisAiPersona): void {
  writePreference(PERSONA_KEY, persona);
}

/** The mode to explain a Shabad in. */
export function readExplainMode(): ExplainMode {
  return readPreference(EXPLAIN_MODE_KEY, EXPLAIN_MODES, DEFAULT_EXPLAIN_MODE);
}

export function setExplainMode(mode: ExplainMode): void {
  writePreference(EXPLAIN_MODE_KEY, mode);
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** The chat persona, live: `[persona, setPersona]`. */
export function useKhalisAiPersona(): [KhalisAiPersona, (persona: KhalisAiPersona) => void] {
  const persona = useSyncExternalStore(
    subscribe,
    readKhalisAiPersona,
    () => DEFAULT_KHALIS_AI_PERSONA,
  );
  return [persona, useCallback((next: KhalisAiPersona) => setKhalisAiPersona(next), [])];
}

/** The explain mode, live: `[mode, setMode]`. */
export function useExplainMode(): [ExplainMode, (mode: ExplainMode) => void] {
  const mode = useSyncExternalStore(subscribe, readExplainMode, () => DEFAULT_EXPLAIN_MODE);
  return [mode, useCallback((next: ExplainMode) => setExplainMode(next), [])];
}
