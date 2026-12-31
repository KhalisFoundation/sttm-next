// Runs a Khalis AI turn, or a regeneration, and turns its streamed events
// into turn state.

import { askTurn, regenerateTurn, TurnEvent, KhalisAiQuotaError, type QuotaInfo, type SupportResources, type TurnStage } from '@/util/khalis-ai-api';
import { banidbVerseIdFromEvidenceId, toBanidbShabadId } from '@/util/khalis-ai-ids';
import { appendThinkingStep, closeLastThinkingStep } from '@/util/ai-thinking';
import { INITIAL, type KhalisAiTurnState } from '@/util/khalis-ai-turn-types';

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
export async function runKhalisAiTurn(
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
export async function runKhalisAiRegeneration(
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
