import { useState, useCallback, useEffect, useRef } from 'react';
import { askTurn, regenerateTurn, resetKhalisAiSession, sendTurnFeedback, TurnEvent, TurnStage, KhalisAiQuotaError, type QuotaInfo, type SupportResources, type TurnFeedback } from '@/util/khalis-ai-api';
import { banidbVerseIdFromEvidenceId, toBanidbShabadId, toKhalisShabadId } from '@/util/khalis-ai-ids';
import { hasSessionToken } from '@/util/auth';
import {
  fetchShabadExplanation,
  ShabadNotFoundError,
  toShabadExplanation,
  type ShabadExplanation,
} from '@/util/explain-api';
import { cacheExplanation } from '@/util/explain-cache';
import { findShabads, type FoundShabad } from '@/util/find-api';
import { routeMessage } from '@/util/route-api';
import type { ExplainableShabad } from '@/util/shabad/explainable-shabad';
import {
  appendThinkingStep,
  closeLastThinkingStep,
  type ThinkingStep,
} from '@/util/ai-thinking';

export type KhalisAiStatus =
  | 'idle'
  | 'loading'
  | 'answered'
  | 'no_match'
  | 'refused'
  | 'error'
  // The daily question limit was hit (server-side, HTTP 429). `quota` carries the
  // limit + reset time for the UI. Not persisted (see isTerminalStatus).
  | 'rate_limited';

export interface KhalisAiTurnState {
  status: KhalisAiStatus;
  // Current progress stage while loading (searching / generating / …).
  stage: TurnStage | null;
  // The grounded answer text (the "rephrasing"), when answered.
  answer: string | null;
  // banidb ShabadID of the selected (primary) shabad.
  selectedShabadId: string | null;
  // banidb ShabadIDs of the related shabads (excludes the selected one).
  relatedShabadIds: string[];
  // The backend's message on a source_only / no_match / refusal / error
  // outcome. Shown as-is for the first two; for a refusal or error the reader
  // sees copy chosen by `code` instead (see util/ai-turn-notice).
  message: string | null;
  // Why the turn ended without an answer: the backend's code on a refusal or
  // error terminal. Absent when the turn answered, and for a failure that
  // never reached the backend (network, parsing) — which is how the UI tells
  // an outage apart from a request that did not get through.
  code?: string | null;
  // On an error terminal: whether the backend expects asking again to work.
  retryable?: boolean;
  // Crisis support the safety check attached to this turn, from the
  // 'support_resources' event. The turn still answers; this sits above it.
  // Kept once the turn settles, and persisted with it.
  supportResources?: SupportResources | null;
  // banidb verseIds of every verse the backend highlighted for the answer
  // (answerVerses, in source order). The answer card marks all of them.
  groundedVerseIds: number[];
  // The first of those — the single verse the full-screen reading pane
  // highlights and the Ang heading cites; null when none was supplied.
  groundedVerseId: number | null;
  // Backend turn identity + version — needed to regenerate this turn grounded in
  // a different shabad (optimistic concurrency uses the version).
  turnId: string | null;
  turnVersion: number | null;
  // The backend's audit trace for this answer, from the answer_complete
  // terminal — what feedback on the answer is addressed to. Null until then,
  // and for a turn that did not answer.
  auditTraceId: string | null;
  // The reader's vote on this answer as last sent to the backend, kept with
  // the turn so it shows after a reload. Null until they vote.
  feedback: TurnFeedback | null;
  // The banidb VerseID to highlight for each related (candidate) ShabadID — from
  // the sources event's per-candidate matchedPassagePreview. Lets a related-shabad card
  // show the verse the AI actually matched instead of the shabad's first line.
  relatedVerseIds?: Record<string, string>;
  // Daily-limit snapshot from the server (x-quota-* headers): set on every turn
  // when present, and carries the limit/reset when status is 'rate_limited'.
  quota?: QuotaInfo | null;
  // Set only on a `/explain <shabadId>` turn: the structured explanation from the
  // explain endpoint, rendered in place of the usual grounded answer.
  explanation?: ShabadExplanation | null;
  // Set only on a `/find <description>` turn: the Shabads the description
  // matched, best first. The first is also the turn's selectedShabadId.
  foundShabads?: FoundShabad[] | null;
  // Set on a find turn that asked about the Shabad ("what raag is … in"): a
  // short sentence answering it, shown above the Shabads.
  findAnswer?: string | null;
  // Set when a plain message was routed to /find because it reads as a search
  // for a Shabad or Bani rather than a question. The reader can still ask for
  // an answer instead.
  routedToFind?: boolean;
  // Append-only record of the passes this turn took, built from the progress
  // events' `detail`. Kept after the turn settles so the answer can be read
  // back against how it was reached. Empty for an explain turn, which answers
  // from its own endpoint and streams no progress.
  thinking: ThinkingStep[];
}

const INITIAL: KhalisAiTurnState = {
  status: 'idle',
  stage: null,
  answer: null,
  selectedShabadId: null,
  relatedShabadIds: [],
  message: null,
  groundedVerseIds: [],
  groundedVerseId: null,
  turnId: null,
  turnVersion: null,
  auditTraceId: null,
  feedback: null,
  thinking: [],
};

// An answer verse as it arrives on the terminal event: the backend-selected
// line(s) the answer is grounded in, whose evidenceId carries the banidb VerseID.
interface AnswerVerse {
  evidenceId?: string;
}

// The banidb verseIds of the verses the AI highlighted, from the backend's
// answerVerses (evidence ids of the form `…:verse:<banidbVerseID>`), in the
// order given. Empty when none carry a verse id (e.g. an older backend that
// does not emit answerVerses).
function answerVerseIds(answerVerses: AnswerVerse[] | undefined): number[] {
  if (!Array.isArray(answerVerses)) return [];
  const ids: number[] = [];
  for (const verse of answerVerses) {
    const id = verse.evidenceId
      ? banidbVerseIdFromEvidenceId(verse.evidenceId)
      : null;
    if (id !== null) ids.push(Number(id));
  }
  return ids;
}

// Translate one streamed Turn event into a state patch. Shared by the initial
// ask (runKhalisAiTurn) and by regeneration (runKhalisAiRegeneration) — both
// stream the same event shapes (progress → sources → terminal).
function applyTurnEvent(
  event: TurnEvent,
  emit: (patch: Partial<KhalisAiTurnState>) => void,
  getState: () => KhalisAiTurnState,
): void {
  if (event.type === 'progress') {
    emit({
      stage: event.data.stage as TurnStage,
      thinking: appendThinkingStep(getState().thinking, event),
    });
    return;
  }
  if (event.type === 'sources') {
    const selected = toBanidbShabadId(event.data.selectedShabadId);
    const candidates = event.data.candidates as Array<{
      shabadId: string;
      matchedPassagePreview?: { verseEvidenceIds?: string[] };
    }>;
    // One pass over the candidates builds both the related ShabadID list and the
    // ShabadID → matched-VerseID map (from the first verse of each candidate's
    // matchedPassagePreview — the verses the reranker named) that lets a
    // related card show the verse the AI matched instead of the shabad's first
    // line.
    const related: string[] = [];
    const relatedVerseIds: Record<string, string> = {};
    for (const candidate of candidates) {
      const shabadId = toBanidbShabadId(candidate.shabadId);
      if (shabadId === null) continue;
      if (shabadId !== selected) related.push(shabadId);
      const evidenceId = candidate.matchedPassagePreview?.verseEvidenceIds?.[0];
      const verseId = evidenceId ? banidbVerseIdFromEvidenceId(evidenceId) : null;
      if (verseId !== null) relatedVerseIds[shabadId] = verseId;
    }
    emit({
      selectedShabadId: selected ?? getState().selectedShabadId,
      relatedShabadIds: related,
      relatedVerseIds,
      thinking: closeLastThinkingStep(getState().thinking, event.emittedAt),
    });
    return;
  }
  if (event.type === 'support_resources') {
    emit({ supportResources: event.data as SupportResources });
    return;
  }
  if (event.type === 'terminal') {
    // Capture the backend turn identity/version (present on every terminal
    // outcome) so this turn can later be regenerated.
    emit({
      turnId: event.data.turnId ?? getState().turnId,
      turnVersion: event.data.turnVersion ?? getState().turnVersion,
      thinking: closeLastThinkingStep(getState().thinking, event.emittedAt),
    });
    const { outcome } = event.data;
    if (outcome === 'answer_complete') {
      emit({
        status: 'answered',
        stage: null,
        answer: event.data.answer?.text ?? null,
        auditTraceId: event.data.auditTraceId ?? null,
        // A new answer (a regeneration) is unrated.
        feedback: null,
        selectedShabadId:
          toBanidbShabadId(event.data.selectedShabad.shabadId) ??
          getState().selectedShabadId,
        groundedVerseIds: answerVerseIds(
          event.data.answerVerses as AnswerVerse[] | undefined,
        ),
        groundedVerseId:
          answerVerseIds(event.data.answerVerses as AnswerVerse[] | undefined)[0] ?? null,
      });
    } else if (outcome === 'source_only') {
      emit({
        status: 'answered',
        stage: null,
        selectedShabadId:
          toBanidbShabadId(event.data.selectedShabadId) ??
          getState().selectedShabadId,
        message: event.data.message ?? null,
      });
    } else if (outcome === 'no_match') {
      emit({ status: 'no_match', stage: null, message: event.data.message ?? null });
    } else if (outcome === 'refusal') {
      emit({
        status: 'refused',
        stage: null,
        code: event.data.code ?? null,
        message: event.data.message ?? null,
      });
    } else {
      emit({
        status: 'error',
        stage: null,
        code: event.data.code ?? null,
        retryable: event.data.retryable === true,
        message: event.data.message ?? null,
      });
    }
  }
}

// Runs a single Khalis AI turn and pushes live state to `onUpdate` as SSE events
// arrive (progress stage → sources → terminal), with ids mapped to banidb
// ShabadIDs. Resolves when the stream closes. Never throws — a failure/abort
// surfaces as a terminal 'error' state (aborts stay silent).
async function runKhalisAiTurn(
  question: string,
  onUpdate: (state: KhalisAiTurnState) => void,
  signal?: AbortSignal,
): Promise<void> {
  let state: KhalisAiTurnState = { ...INITIAL, status: 'loading' };
  const emit = (patch: Partial<KhalisAiTurnState>) => {
    state = { ...state, ...patch };
    onUpdate(state);
  };
  emit({}); // announce the initial loading state

  try {
    await askTurn(
      question,
      (event: TurnEvent) => applyTurnEvent(event, emit, () => state),
      signal,
      (quota: QuotaInfo) => emit({ quota }),
    );
  } catch (err) {
    if (signal?.aborted) return;
    if (err instanceof KhalisAiQuotaError) {
      emit({ status: 'rate_limited', stage: null, quota: err.quota });
    } else {
      emit({ status: 'error', stage: null });
    }
  }
}

// Regenerates an existing backend turn grounded in `selectedShabadId` (a Khalis
// `sttm:shabad:<N>` id), streaming live state to `onUpdate` exactly like a fresh
// turn. Keeps the backend turnId; the version bumps. Never throws — a failure
// surfaces as 'error' (aborts stay silent).
async function runKhalisAiRegeneration(
  turnId: string,
  expectedTurnVersion: number,
  selectedShabadId: string,
  onUpdate: (state: KhalisAiTurnState) => void,
  signal?: AbortSignal,
): Promise<void> {
  let state: KhalisAiTurnState = {
    ...INITIAL,
    status: 'loading',
    turnId,
    turnVersion: expectedTurnVersion,
  };
  const emit = (patch: Partial<KhalisAiTurnState>) => {
    state = { ...state, ...patch };
    onUpdate(state);
  };
  emit({}); // announce the initial loading state

  try {
    await regenerateTurn(
      turnId,
      expectedTurnVersion,
      selectedShabadId,
      (event: TurnEvent) => applyTurnEvent(event, emit, () => state),
      signal,
    );
  } catch {
    if (!signal?.aborted) emit({ status: 'error', stage: null });
  }
}

// One question + its live turn state, as one entry in the conversation thread.
export interface ConversationTurn extends KhalisAiTurnState {
  id: string;
  question: string;
  // Set on an explain turn for the shabad open on the page: the verse (Gurmukhi
  // unicode) its message shows in place of the numeric id. `question` keeps the
  // id, which is what isExplainTurn and the article link read.
  explainVerse?: string | null;
}

/** The message shown for an explain turn — a slash command, so the thread reads
 *  as though the user typed it. */
export const explainCommand = (shabadId: number | string) => `/explain ${shabadId}`;

/** Whether a turn is an explain command rather than a grounded question. An
 *  explain turn talks about the shabad already on the page, so nothing that
 *  follows the newest turn's answer (the reading pane, the URL) should move
 *  for it. */
export const isExplainTurn = (turn: Pick<ConversationTurn, 'question'>) =>
  turn.question.startsWith('/explain ');

// "/explain 23" typed into the composer. Anything after the command is taken
// as the id, so "/explain abc" is an invalid command rather than a question
// for the chat backend to refuse. A bare "/explain" means the shabad open on
// the page.
const EXPLAIN_COMMAND = /^\/explain(?:\s+(.*))?$/iu;

export type ExplainCommand = { shabadId: number } | { current: true } | { invalid: true };

/** Reads an explain command out of a typed question; null when it is not one. */
export function parseExplainCommand(question: string): ExplainCommand | null {
  const match = EXPLAIN_COMMAND.exec(question.trim());
  if (!match) return null;
  const arg = match[1]?.trim() ?? '';
  if (!arg) return { current: true };
  return /^\d+$/u.test(arg) ? { shabadId: Number(arg) } : { invalid: true };
}

/** Whether a turn is a find command. Like an explain turn it is answered by
 *  its own endpoint, not the chat backend. */
export const isFindTurn = (turn: Pick<ConversationTurn, 'question' | 'routedToFind'>) =>
  turn.routedToFind === true || /^\/find(?:\s|$)/iu.test(turn.question);

// "/find tu thakur tum peh ardas" typed into the composer. Everything after
// the command is the reader's description of the Shabad.
const FIND_COMMAND = /^\/find(?:\s+([\s\S]*))?$/iu;

export type FindCommand = { query: string } | { invalid: true };

/** Reads a find command out of a typed question; null when it is not one. */
export function parseFindCommand(question: string): FindCommand | null {
  const match = FIND_COMMAND.exec(question.trim());
  if (!match) return null;
  const query = match[1]?.trim() ?? '';
  return query ? { query } : { invalid: true };
}

// Client-side reasons an explain command ends without an explanation. Not
// backend codes: the copy is composed here (it names the id) and shown as-is
// by util/ai-turn-notice.
export const SHABAD_NOT_FOUND = 'SHABAD_NOT_FOUND';
export const INVALID_EXPLAIN_COMMAND = 'INVALID_EXPLAIN_COMMAND';
export const LOGIN_REQUIRED = 'LOGIN_REQUIRED';
export const INVALID_FIND_COMMAND = 'INVALID_FIND_COMMAND';

/** Shown for a bare `/explain` when no single shabad is open to explain. */
export const NO_OPEN_SHABAD_MESSAGE =
  'Open a shabad to explain it, or type /explain followed by a shabad ID — for example, /explain 23.';

/** What a signed-out reader is told when they try to explain a shabad. */
const LOGIN_REQUIRED_MESSAGE =
  'Sign in to use Explain this Shabad. It is only available to signed-in users.';

/** Shown when a find matched nothing. */
export const FIND_NO_MATCH_MESSAGE =
  'No shabad matched that description. Try other words you remember, or add the raag, writer or Ang.';

export interface KhalisAiConversation {
  turns: ConversationTurn[];
  /** Latest turn — drives the main reading pane + the answer mirror. */
  currentTurn: ConversationTurn | null;
  /** True once the persisted thread has been read from localStorage. Consumers
   *  that seed the chat (e.g. from a URL) must wait for this so they don't run
   *  before the stored thread is restored. */
  hydrated: boolean;
  /** Append a follow-up to the current chat (reuses the session so the backend
   *  threads conversation context across turns). */
  ask: (question: string) => void;
  /** Begin a fresh chat: drop the backend session and replace the thread. */
  start: (question: string) => void;
  /** Clear the thread and drop the session. */
  reset: () => void;
  /** Append an explain turn: posts `/explain <shabadId>` as the question and
   *  answers it from the explain endpoint rather than the chat backend. Only
   *  the id is sent; the backend looks the shabad up itself. `verse`, when
   *  given, is shown in the message in place of the id. */
  explain: (shabadId: number, verse?: string | null) => void;
  /** Re-ground an existing turn's answer in a different (user-chosen) shabad,
   *  by its banidb ShabadID. Updates that turn in place. No-op if the turn is
   *  unsettled, already grounded there, or its backend identity is unknown. */
  regenerate: (turnId: string, banidbShabadId: string) => void;
  /** Send the reader's vote on a turn's answer to the backend, and keep it
   *  with the turn. Rejects when the backend refuses it (rate limit, session
   *  gone); the turn is left as it was. No-op for a turn with no answer. */
  rate: (turnId: string, feedback: TurnFeedback) => Promise<void>;
  /** A turn routed to /find that the reader wants answered as a question
   *  instead: re-sent to the chat backend in place. No-op for other turns. */
  answerInstead: (turnId: string) => void;
}

function conversationTurnId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

const CONVERSATION_STORAGE_KEY = 'khalis-ai:conversation';
// The login state ('in'/'out') the persisted thread belongs to. An anonymous
// visitor's thread and a logged-in user's thread must never mix, so on hydration
// a stored thread whose stamp no longer matches the current login is cleared
// instead of restored (see loadStoredTurns' caller). Both login and logout
// redirect through SSO (a full reload), so this hydration-time check is what
// catches them.
const CONVERSATION_AUTH_KEY = 'khalis-ai:conversation-auth';

// Synchronous snapshot of whether this page load is authenticated — the same
// signal useGetUser keys on (a token in localStorage, or the ?token= the SSO
// callback carries before Layout persists it). Deliberately NOT derived from
// the resolved `user`, so it's stable from first paint and unaffected by the
// async /user fetch.
function currentAuthStamp(): 'in' | 'out' {
  return hasSessionToken() ? 'in' : 'out';
}

// A turn is worth persisting only once it reaches a terminal state — a
// half-streamed 'loading' turn would show a stuck typing bubble on reload, and
// 'rate_limited' is a transient server notice, not a saved answer.
function isTerminalStatus(status: KhalisAiStatus): boolean {
  return (
    status === 'answered' ||
    status === 'no_match' ||
    status === 'refused' ||
    status === 'error'
  );
}

function loadStoredTurns(): ConversationTurn[] {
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

function persistTurns(turns: ConversationTurn[]): void {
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

// Manages a Khalis AI chat as a growing thread of turns. `ask` appends a
// follow-up within the same session; `start` begins a new chat (new session).
// The daily question limit (5/day logged in, 1/day anonymous) is enforced
// server-side (see khalis-ai-quota); a rejected turn comes back as a
// 'rate_limited' turn with a sign-in nudge.
export interface KhalisAiConversationOptions {
  /** The shabad open on the page, which a bare `/explain` explains. Read when
   *  the command is sent; null (or left out) when there is none. */
  currentShabad?: () => ExplainableShabad | null;
}

export function useKhalisAiConversation(
  { currentShabad }: KhalisAiConversationOptions = {},
): KhalisAiConversation {
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  // Latest getter, so the command handlers below keep stable identities.
  const currentShabadRef = useRef(currentShabad);
  currentShabadRef.current = currentShabad;
  const [hydrated, setHydrated] = useState(false);
  // One controller per in-flight turn (keyed by id) so a new follow-up never
  // aborts an earlier turn that is still streaming.
  const controllersRef = useRef<Map<string, AbortController>>(new Map());

  // Restore the persisted thread once on mount (in an effect, not a lazy
  // initializer, so server and client first render the same empty thread).
  //
  // Clear-on-login/logout: if the stored thread's auth stamp no longer matches
  // this load's login state, the visitor logged in or out since it was saved —
  // an anonymous thread and a logged-in thread must not mix, so drop the thread
  // (and the backend session) instead of restoring it. A thread with no stamp
  // (saved before this existed) is grandfathered in and re-stamped, so a deploy
  // doesn't wipe it; its next real login/logout then clears it.
  useEffect(() => {
    const stored = loadStoredTurns();
    let storedStamp: string | null = null;
    try {
      storedStamp = window.localStorage.getItem(CONVERSATION_AUTH_KEY);
    } catch {
      storedStamp = null;
    }
    const authChanged = storedStamp !== null && storedStamp !== currentAuthStamp();
    if (authChanged) {
      resetKhalisAiSession();
      persistTurns([]); // clears the stored thread and re-stamps the new login
    } else {
      if (stored.length) setTurns(stored);
      // Ensure the stamp reflects this login even for a grandfathered thread.
      try {
        window.localStorage.setItem(CONVERSATION_AUTH_KEY, currentAuthStamp());
      } catch {
        // ignore storage failures
      }
    }
    setHydrated(true);
  }, []);

  // Persist settled turns whenever they change — but skip the initial
  // pre-hydration commit (it would clobber storage with the empty starting
  // state). Only terminal turns are stored (a mid-stream 'loading' turn is
  // dropped on load anyway), and a signature guard skips redundant writes so
  // rapid SSE progress events don't each rewrite the whole thread.
  const skipPersistRef = useRef(true);
  const lastPersistedRef = useRef<string | null>(null);
  useEffect(() => {
    if (skipPersistRef.current) {
      skipPersistRef.current = false;
      return;
    }
    const settled = turns.filter((t) => isTerminalStatus(t.status));
    const serialized = JSON.stringify(settled);
    if (serialized === lastPersistedRef.current) return;
    lastPersistedRef.current = serialized;
    persistTurns(settled);
  }, [turns]);

  const runFor = useCallback((id: string, question: string) => {
    const controller = new AbortController();
    controllersRef.current.set(id, controller);
    void runKhalisAiTurn(
      question,
      (state) => {
        setTurns((prev) => prev.map((t) => (t.id === id ? { ...t, ...state } : t)));
      },
      controller.signal,
    ).finally(() => {
      controllersRef.current.delete(id);
    });
  }, []);

  const abortAll = useCallback(() => {
    controllersRef.current.forEach((controller) => controller.abort());
    controllersRef.current.clear();
  }, []);

  // Appends (or, replacing the thread, begins) an explain turn and answers it
  // from the explain endpoint, which bypasses runFor entirely: no tester
  // routing, no legacy fallback, no backend chat session. Only the shabad id
  // is sent; the backend looks up the verses itself.
  //
  // Explaining is for signed-in users only. A signed-out reader still gets the
  // command posted as their message, answered by a sign-in notice in place of
  // the explanation (see KhalisAiEmptyTurn), and nothing is requested.
  const runExplain = useCallback(
    (shabadId: number, replace = false, verse?: string | null) => {
      const id = conversationTurnId();
      const question = explainCommand(shabadId);
      const shown = verse ? { explainVerse: verse } : {};
      if (!hasSessionToken()) {
        const notice: ConversationTurn = {
          id,
          question,
          ...shown,
          ...INITIAL,
          status: 'error',
          code: LOGIN_REQUIRED,
          message: LOGIN_REQUIRED_MESSAGE,
        };
        setTurns((prev) => (replace ? [notice] : [...prev, notice]));
        return;
      }
      const turn: ConversationTurn = { id, question, ...shown, ...INITIAL, status: 'loading' };
      setTurns((prev) => (replace ? [turn] : [...prev, turn]));

      const controller = new AbortController();
      controllersRef.current.set(id, controller);

      fetchShabadExplanation(shabadId, controller.signal)
        .then((explanation) => {
          // The chat shows only the summary; the full article at
          // /explain/<shabadId> reads this back rather than refetching.
          cacheExplanation(shabadId, explanation);
          setTurns((prev) =>
            prev.map((t) =>
              t.id === id
                ? // The shabad explained becomes the turn's shabad, so a
                  // command typed for another shabad brings it into the
                  // reading pane the way an answered question does.
                  { ...t, status: 'answered', explanation, selectedShabadId: String(shabadId) }
                : t,
            ),
          );
        })
        .catch((error: Error) => {
          // Aborted means the thread was cleared or the panel torn down.
          if (error?.name === 'AbortError') return;
          const notFound = error instanceof ShabadNotFoundError;
          setTurns((prev) =>
            prev.map((t) =>
              t.id === id
                ? {
                    ...t,
                    status: 'error',
                    code: notFound ? SHABAD_NOT_FOUND : null,
                    message: notFound
                      ? `No shabad with ID ${shabadId} was found. Check the number and try again.`
                      : error?.message ?? null,
                  }
                : t,
            ),
          );
        })
        .finally(() => {
          controllersRef.current.delete(id);
        });
    },
    [],
  );

  // Answers an existing (loading) turn from the find endpoint. `otherwise`
  // takes over when the find comes back empty or fails (a routed message that
  // was a question after all); without it those show as a no-match or error.
  const findInto = useCallback((id: string, query: string, otherwise?: () => void) => {
    const controller = new AbortController();
    controllersRef.current.set(id, controller);

    findShabads(query, controller.signal)
      .then(({ shabads: found, answer }) => {
        if (found.length === 0 && otherwise) {
          otherwise();
          return;
        }
        setTurns((prev) =>
          prev.map((t) =>
            t.id !== id
              ? t
              : found.length === 0
                ? { ...t, status: 'no_match', message: FIND_NO_MATCH_MESSAGE, foundShabads: [] }
                : // The best match becomes the turn's shabad, so the reading
                  // pane opens it the way an answered question does.
                  {
                    ...t,
                    status: 'answered',
                    foundShabads: found,
                    findAnswer: answer,
                    selectedShabadId: found[0].shabadId,
                    groundedVerseId: found[0].verseId ? Number(found[0].verseId) : null,
                    groundedVerseIds: found[0].verseId ? [Number(found[0].verseId)] : [],
                  },
          ),
        );
      })
      .catch((error: Error) => {
        if (error?.name === 'AbortError') return;
        if (otherwise) {
          otherwise();
          return;
        }
        setTurns((prev) =>
          prev.map((t) =>
            t.id === id ? { ...t, status: 'error', code: null, message: error?.message ?? null } : t,
          ),
        );
      })
      .finally(() => {
        // `otherwise` may have started a new request for this turn.
        if (controllersRef.current.get(id) === controller) controllersRef.current.delete(id);
      });
  }, []);

  // Appends (or, replacing the thread, begins) a find turn and answers it from
  // the find endpoint. Open to every reader: a find is a lookup, not an answer,
  // so it isn't held back for sign-in the way explain is.
  const runFind = useCallback((question: string, query: string, replace: boolean) => {
    const id = conversationTurnId();
    const turn: ConversationTurn = { id, question, ...INITIAL, status: 'loading' };
    setTurns((prev) => (replace ? [turn] : [...prev, turn]));
    findInto(id, query);
  }, [findInto]);

  // With routing on, asks whether a plain message is a question or a search for
  // a Shabad, and answers it the matching way. Every routing failure answers it
  // as a question, as before.
  const routeThenRun = useCallback(
    (id: string, question: string) => {
      const controller = new AbortController();
      controllersRef.current.set(id, controller);
      routeMessage(question, controller.signal)
        .then((routed) => {
          if (controller.signal.aborted) return;
          controllersRef.current.delete(id);
          if (routed.route === 'find') {
            setTurns((prev) => prev.map((t) => (t.id === id ? { ...t, routedToFind: true } : t)));
            // Nothing found: it was probably a question after all, so answer it.
            findInto(id, routed.query, () => {
              setTurns((prev) =>
                prev.map((t) => (t.id === id ? { ...t, routedToFind: false } : t)),
              );
              runFor(id, question);
            });
          } else {
            runFor(id, question);
          }
        })
        .catch(() => {
          // Cancelled while routing (reset or a new chat): the turn is gone.
          controllersRef.current.delete(id);
        });
    },
    [findInto, runFor],
  );

  // Every plain message is routed, signed in or not: find is open to all.
  const send = useCallback(
    (id: string, question: string) => routeThenRun(id, question),
    [routeThenRun],
  );

  // A routed find the reader would rather have answered: replace it with a
  // normal question turn, sent straight to the chat backend.
  const answerInstead = useCallback(
    (turnLocalId: string) => {
      const turn = turnsRef.current.find((t) => t.id === turnLocalId);
      if (!turn?.routedToFind) return;
      controllersRef.current.get(turnLocalId)?.abort();
      controllersRef.current.delete(turnLocalId);
      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnLocalId ? { id: t.id, question: t.question, ...INITIAL, status: 'loading' } : t,
        ),
      );
      runFor(turnLocalId, turn.question);
    },
    [runFor],
  );

  // A typed find command, routed away from the chat backend. Returns false
  // when the question is not one, so the caller sends it on.
  const handleFindCommand = useCallback(
    (question: string, replace: boolean): boolean => {
      const command = parseFindCommand(question);
      if (!command) return false;
      if ('invalid' in command) {
        const turn: ConversationTurn = {
          id: conversationTurnId(),
          question,
          ...INITIAL,
          status: 'error',
          code: INVALID_FIND_COMMAND,
          message: 'Type /find followed by what you remember of the shabad — for example, /find tu thakur tum peh ardas.',
        };
        setTurns((prev) => (replace ? [turn] : [...prev, turn]));
        return true;
      }
      runFind(question, command.query, replace);
      return true;
    },
    [runFind],
  );

  // A typed explain command, routed away from the chat backend. Returns false
  // when the question is not one, so the caller sends it as a question.
  const handleExplainCommand = useCallback(
    (question: string, replace: boolean): boolean => {
      const command = parseExplainCommand(question);
      if (!command) return false;
      if ('invalid' in command) {
        const turn: ConversationTurn = {
          id: conversationTurnId(),
          question,
          ...INITIAL,
          status: 'error',
          code: INVALID_EXPLAIN_COMMAND,
          message: 'Type /explain followed by a shabad ID — for example, /explain 23.',
        };
        setTurns((prev) => (replace ? [turn] : [...prev, turn]));
        return true;
      }
      if ('current' in command) {
        // A bare `/explain`: the shabad open on the page, shown by its verse.
        const open = currentShabadRef.current?.() ?? null;
        if (!open) {
          const turn: ConversationTurn = {
            id: conversationTurnId(),
            question,
            ...INITIAL,
            status: 'error',
            code: INVALID_EXPLAIN_COMMAND,
            message: NO_OPEN_SHABAD_MESSAGE,
          };
          setTurns((prev) => (replace ? [turn] : [...prev, turn]));
          return true;
        }
        runExplain(open.shabadId, replace, open.verse);
        return true;
      }
      // A typed id: shown by its verse when it's the shabad open on the page
      // (only that shabad's verses are at hand), otherwise by the id as typed.
      const open = currentShabadRef.current?.() ?? null;
      const verse = open && Number(open.shabadId) === command.shabadId ? open.verse : undefined;
      runExplain(command.shabadId, replace, verse);
      return true;
    },
    [runExplain],
  );

  const ask = useCallback(
    (question: string) => {
      const q = question.trim();
      if (!q) return;
      if (handleExplainCommand(q, false)) return;
      if (handleFindCommand(q, false)) return;
      const id = conversationTurnId();
      // The daily question limit is enforced server-side (see khalis-ai-quota);
      // the client just sends the turn and renders the 'rate_limited' notice if
      // the server rejects it.
      setTurns((prev) => [...prev, { id, question: q, ...INITIAL, status: 'loading' }]);
      send(id, q);
    },
    [handleExplainCommand, handleFindCommand, send],
  );

  const start = useCallback(
    (question: string) => {
      abortAll();
      resetKhalisAiSession();
      const q = question.trim();
      if (!q) {
        setTurns([]);
        return;
      }
      if (handleExplainCommand(q, true)) return;
      if (handleFindCommand(q, true)) return;
      const id = conversationTurnId();
      setTurns([{ id, question: q, ...INITIAL, status: 'loading' }]);
      send(id, q);
    },
    [abortAll, handleExplainCommand, handleFindCommand, send],
  );

  const reset = useCallback(() => {
    abortAll();
    resetKhalisAiSession();
    setTurns([]);
  }, [abortAll]);

  // The chip's (and the shabad actions menu's) explain: same as a typed
  // `/explain <id>`, shown by `verse` when one is given.
  const explain = useCallback(
    (shabadId: number, verse?: string | null) => {
      runExplain(shabadId, false, verse);
    },
    [runExplain],
  );

  // Latest turns, readable inside the (unmemoized-on-turns) regenerate callback
  // without staleness.
  const turnsRef = useRef(turns);
  turnsRef.current = turns;

  const regenerate = useCallback((turnLocalId: string, banidbShabadId: string) => {
    const turn = turnsRef.current.find((t) => t.id === turnLocalId);
    // Need a settled turn with a known backend identity to regenerate.
    if (!turn || turn.turnId === null || turn.turnVersion === null) return;
    if (turn.status === 'loading') return;
    // Already grounded in this shabad — nothing to do.
    if (turn.status === 'answered' && turn.selectedShabadId === banidbShabadId) return;

    controllersRef.current.get(turnLocalId)?.abort();
    const controller = new AbortController();
    controllersRef.current.set(turnLocalId, controller);

    void runKhalisAiRegeneration(
      turn.turnId,
      turn.turnVersion,
      toKhalisShabadId(banidbShabadId),
      (state) => {
        setTurns((prev) => prev.map((t) => (t.id === turnLocalId ? { ...t, ...state } : t)));
      },
      controller.signal,
    ).finally(() => {
      controllersRef.current.delete(turnLocalId);
    });
  }, []);

  const rate = useCallback(async (turnLocalId: string, feedback: TurnFeedback) => {
    const turn = turnsRef.current.find((t) => t.id === turnLocalId);
    if (!turn?.auditTraceId) return;
    await sendTurnFeedback(turn.auditTraceId, feedback);
    setTurns((prev) => prev.map((t) => (t.id === turnLocalId ? { ...t, feedback } : t)));
  }, []);

  const currentTurn = turns.length > 0 ? turns[turns.length - 1] : null;

  return { turns, currentTurn, hydrated, ask, start, reset, explain, regenerate, rate, answerInstead };
}
