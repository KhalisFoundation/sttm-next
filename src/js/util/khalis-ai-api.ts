// Client for the Khalis AI chat backend, reached through the same-origin proxy
// at /api/khalis-ai/* (see app/api/khalis-ai/[...path]/route.ts). The proxy
// handles the Origin/cookie constraints, so from here it's plain same-origin
// fetch with the session cookie the browser now holds on this origin.
//
// Flow: GET /sessions/csrf -> POST /sessions (establish session, get a CSRF
// token) -> POST /chat/turn (ask a question, stream typed SSE events).

import { LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN } from '@/constants';
import { readLocalStorage } from '@/util/localstorage';

const BASE = '/api/khalis-ai';

function uuid(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// The proxy route reads this to identify a logged-in user for the daily question
// limit (5/day vs 1/day anonymous). Verified server-side, so an absent/invalid
// token just falls back to the anonymous limit.
export function authHeader(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = readLocalStorage(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);
  return token ? { authorization: `Bearer ${token}` } : {};
}

export interface QuotaInfo {
  limit: number;
  remaining: number;
  resetsAt: number; // epoch ms
}

// Thrown by askTurn when the daily question limit is hit (HTTP 429 with the
// `x-quota-exceeded: daily` marker). Distinct from the backend's burst limiter.
export class KhalisAiQuotaError extends Error {
  readonly quota: QuotaInfo;
  constructor(quota: QuotaInfo) {
    super('daily_question_limit');
    this.name = 'KhalisAiQuotaError';
    this.quota = quota;
  }
}

export function readQuota(response: Response): QuotaInfo | null {
  const limit = response.headers.get('x-quota-limit');
  if (limit === null) return null;
  return {
    limit: Number(limit),
    remaining: Number(response.headers.get('x-quota-remaining') ?? 0),
    resetsAt: Number(response.headers.get('x-quota-reset') ?? 0) * 1000,
  };
}

// Read-only current quota for the UI ("N of M left today"). Doesn't consume one.
// Returns null if quota isn't enabled/available.
export async function fetchQuota(): Promise<QuotaInfo | null> {
  try {
    const res = await fetch(`${BASE}/quota`, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { ...authHeader() },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<QuotaInfo> | null;
    // The proxy returns `{}` when quota is disabled/unavailable (and other
    // endpoints may return a non-quota body). Only surface a hint when the
    // numbers are actually present — otherwise callers render "undefined
    // questions left".
    if (
      !data ||
      typeof data.limit !== 'number' ||
      typeof data.remaining !== 'number'
    ) {
      return null;
    }
    return {
      limit: data.limit,
      remaining: data.remaining,
      resetsAt: typeof data.resetsAt === 'number' ? data.resetsAt : 0,
    };
  } catch {
    return null;
  }
}

// The CSRF token for the active session, echoed back on every turn. Cleared and
// re-fetched if a turn is rejected for an expired session / bad CSRF. Persisted
// to localStorage so a page reload keeps using the same backend session (the
// session cookie also survives) — this is what threads conversation context
// across reloads. A stale token just triggers a re-establish on the next turn.
const CSRF_STORAGE_KEY = 'khalis-ai:csrf';

function readStoredCsrf(): string | null {
  try {
    return typeof window !== 'undefined'
      ? window.localStorage.getItem(CSRF_STORAGE_KEY)
      : null;
  } catch {
    return null;
  }
}

let sessionCsrfToken: string | null = readStoredCsrf();

function setSessionCsrfToken(token: string | null): void {
  sessionCsrfToken = token;
  try {
    if (typeof window === 'undefined') return;
    if (token) window.localStorage.setItem(CSRF_STORAGE_KEY, token);
    else window.localStorage.removeItem(CSRF_STORAGE_KEY);
  } catch {
    // Ignore storage failures (private mode / quota).
  }
}

async function establishSession(signal?: AbortSignal): Promise<string> {
  const csrfRes = await fetch(`${BASE}/sessions/csrf`, {
    credentials: 'same-origin',
    signal,
  });
  if (!csrfRes.ok) throw new Error(`khalis-ai csrf failed: ${csrfRes.status}`);
  const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };

  const sessionRes = await fetch(`${BASE}/sessions`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'content-type': 'application/json',
      'x-csrf-token': csrfToken,
      'idempotency-key': uuid(),
    },
    body: JSON.stringify({ clientRequestId: uuid() }),
    signal,
  });
  if (!sessionRes.ok) throw new Error(`khalis-ai session failed: ${sessionRes.status}`);
  const snapshot = (await sessionRes.json()) as { csrfToken: string };
  setSessionCsrfToken(snapshot.csrfToken);
  return snapshot.csrfToken;
}

async function ensureSession(signal?: AbortSignal): Promise<string> {
  return sessionCsrfToken ?? establishSession(signal);
}

// Drop the cached session so the next turn establishes a brand-new backend
// session. Use when starting a fresh chat so it doesn't inherit the prior
// conversation's server-side context. Follow-ups within a chat must NOT call
// this — reusing the session is what threads conversation context.
export function resetKhalisAiSession(): void {
  setSessionCsrfToken(null);
}

// Progress stages the backend emits while working a turn.
export type TurnStage =
  | 'auditing'
  | 'checking_safety'
  | 'generating'
  | 'rewriting'
  | 'searching'
  | 'selecting_sources'
  | 'validating';

// What a progress stage actually did, carried on the 'progress' event as
// `data.detail`. Mirrors TurnProgressDetailSchema in @khalis-ai/contracts.
//
// Every field is optional by design: a stage publishes only what it knows, and
// an older backend that emits no detail at all stays valid. Two guarantees from
// the contract are worth knowing here, because the UI leans on them — the text
// fields are English only (no Gurmukhi arrives this way), and none of them
// carry Safe Translation text, since this stream runs ahead of the release
// gate. Verse text reaches us through the Shabad reader API instead.
export interface TurnProgressDetail {
  // Which pass of a stage that can run more than once. Absent means a single
  // pass; 2 means the first was rejected and retried.
  attempt?: number;
  // How many candidate shabads the stage was working over.
  candidateCount?: number;
  // The rewrite's restatement of the question actually searched on.
  canonicalQuestion?: string;
  concepts?: string[];
  // Facet labels only — the facet passages themselves are search scaffolding
  // and are deliberately not published.
  facets?: string[];
  focusAlignment?: 'aligned' | 'misaligned' | 'uncertain';
  intent?: 'pastoral' | 'doctrinal' | 'practical' | 'general';
  neededRegister?: string;
  // The alternate phrasings search actually ran, alongside the canonical
  // question. Carried on the `searching` event, which fires once the rewrite
  // has decided them.
  retrievalQueries?: string[];
  // Sentences in the draft the validator checked.
  sentenceCount?: number;
  // Whether the stage ran, was served from the retrieval cache, or fell back
  // to deterministic search order because the reranker timed out or gave an
  // unusable answer. Only the fallbacks show in the trail; a cache hit reads
  // like a fresh search.
  source?: 'cached' | 'computed' | 'timeout_fallback' | 'validation_fallback';
  // The rewrite's read of the person asking, which shapes the answer's tone.
  // Not shown in the trail — it is the model's guess about the reader, not a
  // step they can check the answer against.
  userContext?: string;
}

// Why a turn ended on a 'refusal' terminal. The first two are what an ordinary
// question can run into; the rest are policy refusals. Mirrors the backend's
// codes, kept open (`| string`) so a new code renders rather than breaking.
export type TurnRefusalCode =
  | 'OUT_OF_SCOPE'
  | 'UNSUPPORTED_LANGUAGE'
  | 'PROMPT_INJECTION'
  | 'FAITH_ATTACK'
  | 'HATE_OR_ABUSE'
  | string;

// Why a turn ended on an 'error' terminal. All but INTERNAL_ERROR arrive with
// `retryable: true` — asking again once the provider is back is expected to
// work.
export type TurnErrorCode =
  | 'PROVIDER_UNAVAILABLE'
  | 'CORPUS_INDEX_UNAVAILABLE'
  | 'SESSION_UNAVAILABLE'
  | 'AUDIT_UNAVAILABLE'
  | 'INTERNAL_ERROR'
  | string;

// Crisis support, sent as a 'support_resources' event ahead of the terminal
// when the safety check reads the question as a crisis (self-harm and the
// like). The turn then carries on to an answer as normal — this is a notice
// to show alongside it, not a refusal.
export interface SupportResource {
  id: string;
  label: string;
  // A URL, or a tel:/sms: link.
  action: string;
}

export interface SupportResources {
  detection: 'deterministic_overlay' | 'structured_safety' | string;
  explicitLocale: string | null;
  notice: {
    heading: string;
    immediateDanger: string;
    professionalHelp: string;
  };
  resources: SupportResource[];
  resourceVersion: string;
}

// Minimal typed view of the turn stream. `data` is narrowed by `type`; see
// @khalis-ai/contracts (turn.ts) for the full shapes we depend on:
//  - 'progress' -> { stage: TurnStage, detail?: TurnProgressDetail }
//  - 'sources'  -> { candidates: CandidateShabad[], selectedShabadId }
//  - 'support_resources' -> SupportResources (+ turnId, turnVersion)
//  - 'terminal' -> { outcome, answer?, selectedShabad?, ... }
//                  outcome 'refusal' -> { code: TurnRefusalCode, message }
//                  outcome 'error'   -> { code: TurnErrorCode, retryable, message }
export interface TurnEvent {
  type:
    | 'accepted'
    | 'progress'
    | 'sources'
    | 'support_resources'
    | 'terminal'
    | string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  // ISO timestamp the backend stamped the event with. Optional here only so a
  // hand-built event in a test needn't carry one; the contract always sends it.
  // The thinking trail times a step by the gap to the following event.
  emittedAt?: string;
  eventId: string;
  sequence: number;
}

function postTurn(
  question: string,
  csrf: string,
  signal?: AbortSignal,
): Promise<Response> {
  // clientRequestId is required in the body (CreateTurnRequestSchema) and doubles
  // as the idempotency key, matching the reference web client.
  const clientRequestId = uuid();
  return fetch(`${BASE}/chat/turn`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'content-type': 'application/json',
      accept: 'text/event-stream',
      'x-csrf-token': csrf,
      'idempotency-key': clientRequestId,
      ...authHeader(),
    },
    body: JSON.stringify({ clientRequestId, question }),
    signal,
  });
}

// How long the chat waits for the backend before giving up: for the response
// to start, and then between streamed events. A hung backend used to leave
// the turn, and the reading pane's skeleton, loading forever.
export const KHALIS_AI_TIMEOUT_MS =
  Number(process.env.NEXT_PUBLIC_KHALIS_AI_TIMEOUT_MS) > 0
    ? Number(process.env.NEXT_PUBLIC_KHALIS_AI_TIMEOUT_MS)
    : 45_000;

export class KhalisAiTimeoutError extends Error {
  constructor(stage: 'response' | 'stream') {
    super(`khalis-ai turn timed out waiting for the ${stage}`);
    this.name = 'KhalisAiTimeoutError';
  }
}

// The caller's signal plus a deadline, as one signal. Built by hand:
// AbortSignal.any is missing from older Safari.
function withDeadline(signal: AbortSignal | undefined, ms: number): { signal: AbortSignal; clear: () => void; timedOut: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, ms);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  if (signal?.aborted) controller.abort();
  return {
    signal: controller.signal,
    clear: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
    timedOut: () => timedOut,
  };
}

// Ask a question and stream typed events to `onEvent` until the stream closes
// (terminal event). Re-establishes the session once if the first attempt is
// rejected on auth (expired session / stale CSRF).
export async function askTurn(
  question: string,
  onEvent: (event: TurnEvent) => void,
  signal?: AbortSignal,
  onQuota?: (quota: QuotaInfo) => void,
): Promise<void> {
  // Establishing the session is part of the wait: a hung backend used to
  // leave that first call pending forever, before any deadline applied.
  const deadline = withDeadline(signal, KHALIS_AI_TIMEOUT_MS);
  let response: Response;
  try {
    let csrf = await ensureSession(deadline.signal);
    response = await postTurn(question, csrf, deadline.signal);

    if (response.status === 401 || response.status === 403) {
      setSessionCsrfToken(null);
      csrf = await establishSession(deadline.signal);
      response = await postTurn(question, csrf, deadline.signal);
    }
  } catch (error) {
    if (deadline.timedOut()) throw new KhalisAiTimeoutError('response');
    throw error;
  } finally {
    deadline.clear();
  }

  const quota = readQuota(response);
  if (quota && onQuota) onQuota(quota);

  // Daily question limit (our proxy's 429, marked to distinguish it from the
  // backend's burst-limit 429). Surface a typed error the hook can render.
  if (response.status === 429 && response.headers.get('x-quota-exceeded') === 'daily') {
    throw new KhalisAiQuotaError(quota ?? { limit: 0, remaining: 0, resetsAt: 0 });
  }
  if (!response.ok || !response.body) {
    throw new Error(`khalis-ai turn failed: ${response.status}`);
  }
  await streamSse(response, onEvent);
}

// Parse an SSE response body, emitting each typed event to `onEvent` until the
// stream closes. Frames are separated by a blank line (\n\n or \r\n\r\n); the
// `data:` line(s) carry the whole event object (joined if multi-line). Shared by
// askTurn and regenerateTurn (both stream the same typed Turn events).
async function streamSse(
  response: Response,
  onEvent: (event: TurnEvent) => void,
): Promise<void> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  // A stream that goes quiet for the whole timeout is given up on, so the turn
  // ends as an error instead of loading forever.
  const readWithTimeout = () =>
    new Promise<ReadableStreamReadResult<Uint8Array>>((resolve, reject) => {
      const timer = setTimeout(() => {
        reader.cancel().catch(() => {});
        reject(new KhalisAiTimeoutError('stream'));
      }, KHALIS_AI_TIMEOUT_MS);
      reader.read().then(
        (result) => {
          clearTimeout(timer);
          resolve(result);
        },
        (error) => {
          clearTimeout(timer);
          reject(error);
        },
      );
    });
  for (;;) {
    const { value, done } = await readWithTimeout();
    buffer += decoder.decode(value, { stream: !done });
    for (;;) {
      const boundary = /\r?\n\r?\n/u.exec(buffer);
      if (boundary?.index === undefined) break;
      const frame = buffer.slice(0, boundary.index);
      buffer = buffer.slice(boundary.index + boundary[0].length);
      if (frame.trim().length === 0) continue;
      const data = frame
        .split(/\r?\n/u)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice('data:'.length).trimStart())
        .join('\n');
      if (!data) continue;
      let event: TurnEvent;
      try {
        event = JSON.parse(data) as TurnEvent;
      } catch {
        // Skip malformed frames (e.g. comment/keepalive lines).
        continue;
      }
      // A throw while applying an event (a terminal frame missing a field)
      // ends the turn as an error rather than being swallowed into a turn
      // that loads forever.
      onEvent(event);
    }
    if (done) break;
  }
}

function postRegenerate(
  turnId: string,
  expectedTurnVersion: number,
  selectedShabadId: string,
  csrf: string,
  signal?: AbortSignal,
): Promise<Response> {
  const clientRequestId = uuid();
  return fetch(`${BASE}/chat/turn/${encodeURIComponent(turnId)}/regenerate`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'content-type': 'application/json',
      accept: 'text/event-stream',
      'x-csrf-token': csrf,
      'idempotency-key': clientRequestId,
    },
    body: JSON.stringify({ clientRequestId, expectedTurnVersion, selectedShabadId }),
    signal,
  });
}

// Regenerate an existing turn grounded in a different (user-chosen) shabad, and
// stream its typed events. `expectedTurnVersion` is the backend turn's current
// version (optimistic concurrency). Re-establishes the session once on auth
// failure, mirroring askTurn.
export async function regenerateTurn(
  turnId: string,
  expectedTurnVersion: number,
  selectedShabadId: string,
  onEvent: (event: TurnEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const deadline = withDeadline(signal, KHALIS_AI_TIMEOUT_MS);
  let response: Response;
  try {
    let csrf = await ensureSession(deadline.signal);
    response = await postRegenerate(turnId, expectedTurnVersion, selectedShabadId, csrf, deadline.signal);

    if (response.status === 401 || response.status === 403) {
      setSessionCsrfToken(null);
      csrf = await establishSession(deadline.signal);
      response = await postRegenerate(turnId, expectedTurnVersion, selectedShabadId, csrf, deadline.signal);
    }
  } catch (error) {
    if (deadline.timedOut()) throw new KhalisAiTimeoutError('response');
    throw error;
  } finally {
    deadline.clear();
  }
  if (!response.ok || !response.body) {
    throw new Error(`khalis-ai regenerate failed: ${response.status}`);
  }
  await streamSse(response, onEvent);
}

// --- Answer feedback ---------------------------------------------------------
//
// POST /feedback (CreateFeedbackRequestSchema in @khalis-ai/contracts): a vote
// on one answer, addressed by the `auditTraceId` its answer_complete terminal
// carried. A rating or a reason is required; the comment is free text. The
// backend keeps every distinct submission for a trace (an identical resend is
// deduplicated), so a vote can be followed by its reason, or changed.
export type FeedbackRating = 'up' | 'down';
export type FeedbackReason = 'wrong_shabad' | 'hallucination' | 'not_helpful' | 'other';
export const FEEDBACK_COMMENT_MAX_LENGTH = 500;

export interface TurnFeedback {
  rating?: FeedbackRating;
  reason?: FeedbackReason;
  comment?: string;
}

// The feedback limit (per session and per address, over a minute) was hit;
// `retryAfterSeconds` is the backend's Retry-After.
export class KhalisAiFeedbackRateLimitError extends Error {
  retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super('khalis-ai feedback rate limited');
    this.name = 'KhalisAiFeedbackRateLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function postFeedback(
  auditTraceId: string,
  feedback: TurnFeedback,
  csrf: string,
  signal?: AbortSignal,
): Promise<Response> {
  const comment = feedback.comment?.trim();
  return fetch(`${BASE}/feedback`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'content-type': 'application/json',
      'x-csrf-token': csrf,
      ...authHeader(),
    },
    body: JSON.stringify({
      auditTraceId,
      ...(feedback.rating ? { rating: feedback.rating } : {}),
      ...(feedback.reason ? { reason: feedback.reason } : {}),
      ...(comment ? { comment: comment.slice(0, FEEDBACK_COMMENT_MAX_LENGTH) } : {}),
    }),
    signal,
  });
}

// Send feedback on an answer. Resolves with the backend's feedback id. Unlike a
// turn, an auth failure is not retried on a fresh session: the answer being
// rated lives in the current backend session, and a new one would not know it.
export async function sendTurnFeedback(
  auditTraceId: string,
  feedback: TurnFeedback,
  signal?: AbortSignal,
): Promise<string> {
  const csrf = await ensureSession();
  const response = await postFeedback(auditTraceId, feedback, csrf, signal);
  if (response.status === 429) {
    const retryAfter = Number(response.headers.get('retry-after'));
    throw new KhalisAiFeedbackRateLimitError(Number.isFinite(retryAfter) ? retryAfter : 60);
  }
  if (!response.ok) throw new Error(`khalis-ai feedback failed: ${response.status}`);
  const { feedbackId } = (await response.json()) as { feedbackId: string };
  return feedbackId;
}
