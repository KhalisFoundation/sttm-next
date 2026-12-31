import type { TurnEvent, TurnProgressDetail, TurnStage } from '@/util/khalis-ai-api';

// One pass the backend took while working a turn, as the reader sees it. The
// backend publishes these as `progress` events carrying a `detail` describing
// what the pass decided (see TurnProgressDetail); this turns the stream of them
// into an append-only record that outlives the turn, so the answer can be read
// back against how it was reached.
export interface ThinkingStep {
  detail: TurnProgressDetail | null;
  // Filled once the following event arrives, from the gap between timestamps.
  durationMs: number | null;
  emittedAt: string | null;
  label: string;
  stage: TurnStage;
}

// What a turn stage is called, in the reader's terms. `live` is shown while
// the stage runs (beside the typing dots, and as the title of the running
// step in the thinking trail); `done` is how the trail records it afterwards.
// The two differ in tense on purpose: the trail is a record of how the answer
// was reached, and its detail lines already read as things that happened.
export interface StageLabels {
  live: string;
  done: string;
}

const AI_STAGE_LABELS: Record<string, StageLabels> = {
  rewriting: { live: 'Understanding your question…', done: 'Understood the question' },
  searching: { live: 'Searching Gurbani for shabads…', done: 'Searched Gurbani' },
  selecting_sources: {
    live: 'Choosing the most relevant shabads…',
    done: 'Chose the shabads to answer from',
  },
  generating: { live: 'Writing an answer…', done: 'Wrote the answer' },
  validating: {
    live: 'Checking the answer against the shabads…',
    done: 'Checked the answer against the shabads',
  },
  // The first stage of every turn: the question is screened before anything
  // is done with it.
  checking_safety: { live: 'Checking your message…', done: 'Checked the message' },
  // The last stage changes nothing the reader can see, so the live label says
  // how far along the turn is rather than what the pass is doing.
  auditing: { live: 'Almost done…', done: 'Ran final checks' },
};

// A second pass at writing means the first draft failed a check. From the
// reader's side that is the answer getting better, not the turn failing, so
// it is named as such rather than as a retry.
const REWRITE_ANSWER_LABELS: StageLabels = {
  live: 'Writing a better answer…',
  done: 'Rewrote the answer',
};

// The rewrite pass is one model call that works out what the question is
// really asking and then decides what to search on, so the backend reports
// it as a single stage. After this long the live label moves on to the second
// half, so a longer pass reads as progress rather than a stall.
export const REWRITE_PHASE_AFTER_MS = 3_000;

// The search runs every retrieval query in one go and reports nothing per
// query, so the live label counts through them on the client — this long on
// each — and holds on the last until the stage ends. Paced so a search that
// finishes early still showed a few of them, and a slow one is seen to be
// working through the list rather than stuck. The live label shows only the
// count; the trail lists the phrasings themselves once the stage is recorded.
export const SEARCH_QUERY_PHASE_MS = 2_000;

// How often the live clock behind these labels ticks (see useStageElapsed).
// Every phase boundary above is a multiple of it.
export const STAGE_TICK_MS = 1_000;

// Which retrieval query (1-based) the searching stage is shown working on
// after this long, with how many there are; null when the stage named none.
export function searchingPosition(
  detail: TurnProgressDetail | null,
  elapsedMs: number,
): { current: number; total: number } | null {
  const total = detail?.retrievalQueries?.length ?? 0;
  if (!total) return null;
  const current = Math.min(Math.floor(elapsedMs / SEARCH_QUERY_PHASE_MS) + 1, total);
  return { current, total };
}

// The label for a stage that is still running, given how long it has been.
export function liveStageLabel(
  stage: TurnStage | null,
  elapsedMs: number,
  detail: TurnProgressDetail | null = null,
): string {
  if (stage === 'rewriting' && elapsedMs >= REWRITE_PHASE_AFTER_MS) {
    return 'Deciding what to search for…';
  }
  if (stage === 'searching') {
    const position = searchingPosition(detail, elapsedMs);
    if (position !== null) {
      return `Searching Gurbani (${position.current} of ${position.total})…`;
    }
  }
  if (stage === 'generating' && (detail?.attempt ?? 1) > 1) return REWRITE_ANSWER_LABELS.live;
  return (stage && AI_STAGE_LABELS[stage]?.live) || 'Asking Khalis AI…';
}

// How the trail records a stage once it has run. A stage the client does not
// know yet keeps its raw name rather than being dropped from the record.
export function doneStageLabel(stage: TurnStage, detail: TurnProgressDetail | null): string {
  const labels = AI_STAGE_LABELS[stage];
  if (labels === undefined) return stage;
  if ((detail?.attempt ?? 1) === 1) return labels.done;
  // A second pass means the first was rejected, which is the part worth seeing.
  return stage === 'generating' ? REWRITE_ANSWER_LABELS.done : `${labels.done} again`;
}

// Reads as reasoning rather than telemetry: each line says what the pass
// decided, in the reader's terms. Order is fixed rather than following the
// detail object, so every step's lines read in the same sequence.
export function thinkingDetailLines(detail: TurnProgressDetail | null): string[] {
  if (!detail) return [];
  const lines: string[] = [];
  // A cache hit (`source: 'cached'`) is not called out: the trail reads the
  // same as for a fresh search, from the detail the stage carries either way.
  // The fallbacks are, since they change what the answer was drawn from.
  if (detail.source === 'timeout_fallback') {
    lines.push('Kept the search order — the ranking step took too long');
  }
  if (detail.source === 'validation_fallback') {
    lines.push('Kept the search order — the ranking step gave an unusable answer');
  }
  if (detail.canonicalQuestion) lines.push(`Searched on: ${detail.canonicalQuestion}`);
  // Every other way the question was put to the search, one per line, so the
  // reader can see what the shabads were actually found by.
  detail.retrievalQueries?.forEach((query) => lines.push(`Also searched: ${query}`));
  if (detail.concepts?.length) lines.push(`Concepts: ${detail.concepts.join(', ')}`);
  if (detail.facets?.length) lines.push(`Angles searched: ${detail.facets.join(', ')}`);
  if (detail.intent) lines.push(`Read as a ${detail.intent} question`);
  if (detail.neededRegister) lines.push(`Tone called for: ${detail.neededRegister}`);
  if (detail.candidateCount !== undefined) {
    lines.push(
      detail.candidateCount === 1
        ? '1 shabad considered'
        : `${detail.candidateCount} shabads considered`,
    );
  }
  if (detail.sentenceCount !== undefined) {
    lines.push(
      detail.sentenceCount === 1
        ? '1 sentence checked against the translation'
        : `${detail.sentenceCount} sentences checked against the translation`,
    );
  }
  if (detail.focusAlignment) lines.push(`Focus verse: ${detail.focusAlignment}`);
  return lines;
}

// The title of the step still running in the trail: the live label, so the
// reader sees the same phase the typing dots show.
export function runningStepLabel(step: ThinkingStep, elapsedMs: number): string {
  return liveStageLabel(step.stage, elapsedMs, step.detail);
}

// A step's duration is the gap until the next event, so it is closed out when
// the following one arrives — or when the turn reaches its terminal. Returns
// the same array when there is nothing to close, so React sees no new state.
export function closeLastThinkingStep(
  steps: ThinkingStep[],
  emittedAt: string | undefined,
): ThinkingStep[] {
  const last = steps[steps.length - 1];
  if (last === undefined || last.durationMs !== null) return steps;
  const elapsed =
    last.emittedAt && emittedAt ? Date.parse(emittedAt) - Date.parse(last.emittedAt) : NaN;
  return [
    ...steps.slice(0, -1),
    { ...last, durationMs: Number.isFinite(elapsed) && elapsed >= 0 ? elapsed : null },
  ];
}

// Closes the running step and appends the one this progress event announces.
export function appendThinkingStep(steps: ThinkingStep[], event: TurnEvent): ThinkingStep[] {
  const detail = (event.data?.detail as TurnProgressDetail | undefined) ?? null;
  const stage = event.data?.stage as TurnStage;
  return [
    ...closeLastThinkingStep(steps, event.emittedAt),
    {
      detail,
      durationMs: null,
      emittedAt: event.emittedAt ?? null,
      label: doneStageLabel(stage, detail),
      stage,
    },
  ];
}

// Null below 10ms — a duration that small is noise, and printing "3ms" invites
// the reader to compare numbers that don't mean anything.
export function formatStepDuration(durationMs: number | null): string | null {
  if (durationMs === null || durationMs < 10) return null;
  return durationMs < 1_000 ? `${durationMs}ms` : `${(durationMs / 1_000).toFixed(1)}s`;
}
