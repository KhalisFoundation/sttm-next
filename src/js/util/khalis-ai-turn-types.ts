// The state of one Khalis AI turn, and of a turn in the conversation thread.

import type { TurnStage, QuotaInfo, SupportResources, TurnFeedback } from '@/util/khalis-ai-api';
import type { ShabadExplanation } from '@/util/explain-api';
import type { FoundShabad } from '@/util/find-api';
import type { ThinkingStep } from '@/util/ai-thinking';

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

export const INITIAL: KhalisAiTurnState = {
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

// One question + its live turn state, as one entry in the conversation thread.
export interface ConversationTurn extends KhalisAiTurnState {
  id: string;
  question: string;
  // Set on an explain turn for the shabad open on the page: the verse (Gurmukhi
  // unicode) its message shows in place of the numeric id. `question` keeps the
  // id, which is what isExplainTurn and the article link read.
  explainVerse?: string | null;
}
