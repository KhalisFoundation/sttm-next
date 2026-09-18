// Client for the Khalis AI "explain this Shabad" endpoint.
//
// Reached through the same-origin proxy at /api/khalis-ai/* (see
// app/api/khalis-ai/[...path]/route.ts). That proxy already prefixes
// `/api/khalis-ai/v1/`, so the path here is just `explain` — it lands on the
// backend's /api/khalis-ai/v1/explain. Sending 'v1/explain' from here would
// double the prefix.
//
// Unlike chat/turn this endpoint is not tied to the daily question quota, so it
// sends no auth header: `authHeader()` exists purely so the proxy can identify a
// user for quota, and the proxy never forwards Authorization upstream anyway.
// Backend session auth travels on the cookie the proxy does forward.

import { buildApiUrl } from '@sttm/banidb';

import type { Verse } from '@/components/ShabadReview/interfaces';
import type { AiTranslationEntry, AiTranslationsResponse } from '@/types/ai-translations';
import { DEFAULT_EXPLAIN_MODE, type ExplainMode } from '@/util/khalis-ai-preferences';

const BASE = '/api/khalis-ai';

/** One verse as the explain endpoint wants it. */
export interface ExplainVerseInput {
  gurmukhi: string;
  /** Prof Sahib Singh's Punjabi teeka (translation.pu.ss). */
  puu_ss: string;
  /** Prof Sahib Singh's full English translation (`translation.ai.ss` on the
   *  merged verse), not the abridged short version. */
  translation: string;
}

/** One stage of the shabad's argument, in order. */
export interface ExplainProgressionStep {
  heading: string;
  text: string;
}

/**
 * A run of one or more verses explained together. Every input verse (bar
 * headings) lands in exactly one passage, in order, Gurmukhi verbatim.
 */
export interface ExplainedPassage {
  gurmukhi: string[];
  /** Markdown — inline emphasis and paragraph breaks. */
  explanation: string;
}

export interface ExplainKeyTerm {
  term: string;
  meaning: string;
}

export type ExplainPracticeKind = 'notice' | 'remember' | 'practice';

export interface ExplainPractice {
  kind: ExplainPracticeKind;
  text: string;
}

/** Where another published reading of a line departs from Prof. Sahib Singh's. */
export interface ExplainInterpretation {
  source: string;
  url: string;
  verse: string;
  kind: 'grammatical' | 'substantive';
  sahib_singh_reading: string;
  other_reading: string;
  difference: string;
  effect_on_meaning: string;
}

/**
 * Response body — mirrors EXPLAIN_SHABAD_SCHEMA on the backend. `teaching`
 * and each passage's `explanation` are Markdown (paragraphs + inline
 * emphasis); everything else is plain text. Every field is always present;
 * the arrays may be empty except `passages` and `living_this_teaching`.
 */
export interface ShabadExplanation {
  /** Two to four short paragraphs: the problem, the teaching, the change asked
   *  for, and where it leads. */
  teaching: string;
  /** Empty for a shabad too short to have a progression. */
  progression: ExplainProgressionStep[];
  passages: ExplainedPassage[];
  key_terms: ExplainKeyTerm[];
  living_this_teaching: ExplainPractice[];
  /** Empty when nothing differs, or the source lookup failed. */
  other_interpretations: ExplainInterpretation[];
  /** The whole teaching in one memorable thought. */
  one_thought: string;
}

/**
 * Shape banidb verses into the endpoint's payload.
 *
 * `verse.unicode` is the real Gurmukhi (U+0A00 block); `verse.gurmukhi` is the
 * legacy ASCII form that only reads as Gurmukhi in the bundled fonts, so it
 * would reach the model as latin gibberish. Same reason the teeka is taken as
 * `pu.ss.unicode` rather than `pu.ss.gurmukhi`.
 *
 * The English comes from `translation.ai.ss`. That block is NOT on the banidb
 * payload — the reading pane merges it in from /api/ai-translations and stores
 * the result on the shabad context, so this must be given the merged verses the
 * shabad page already holds. Note `ai.ss` is Prof Sahib Singh's full
 * translation; `ai.pss` is the word-by-word pad arth and `ai.pssSimple` the
 * abridged version (see ShabadContent's mergeAiTranslations).
 *
 * Verses missing both meanings are dropped — they'd give the model a line with
 * nothing to explain from.
 */
export function toExplainVerses(verses: Verse[]): ExplainVerseInput[] {
  return verses
    .map((verse) => ({
      gurmukhi: verse.verse?.unicode ?? '',
      puu_ss: verse.translation?.pu?.ss?.unicode ?? '',
      translation: verse.translation?.ai?.ss ?? '',
    }))
    .filter((verse) => verse.gurmukhi && (verse.puu_ss || verse.translation));
}

// Thrown by loadExplainVerses when banidb has no shabad with the given id.
export class ShabadNotFoundError extends Error {
  constructor(public readonly shabadId: number) {
    super(`shabad ${shabadId} not found`);
    this.name = 'ShabadNotFoundError';
  }
}

/**
 * Loads a shabad by its banidb id, shaped for the explain endpoint — for an
 * `/explain <id>` typed into the composer, where the shabad is not the one
 * the reading pane holds (and may not exist at all).
 *
 * banidb carries the Gurmukhi and Prof Sahib Singh's Punjabi teeka; the
 * English comes from /api/ai-translations, merged in the same way the
 * reading pane does (its `pss` entries → `translation.ai.ss`). That second
 * request is best-effort: without it the explanation still has the teeka to
 * work from.
 */
export async function loadExplainVerses(
  shabadId: number,
  signal?: AbortSignal,
): Promise<ExplainVerseInput[]> {
  const res = await fetch(buildApiUrl({ id: shabadId, API_URL: process.env.API_URL }), {
    signal,
  });
  if (res.status === 404) throw new ShabadNotFoundError(shabadId);
  if (!res.ok) throw new Error(`shabad request failed: ${res.status}`);
  const data = await res.json();
  const verses: Verse[] = Array.isArray(data?.verses) ? data.verses : [];
  if (!verses.length) throw new ShabadNotFoundError(shabadId);

  const ai = await fetch('/api/ai-translations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      verse_id: verses.map((verse) => verse.verseId).filter((id) => id != null),
      bani_type: 'shabad',
    }),
    signal,
  })
    .then((r) => (r.ok ? (r.json() as Promise<AiTranslationsResponse>) : null))
    .catch((error: Error) => {
      if (error?.name === 'AbortError') throw error;
      return null;
    });

  return toExplainVerses(
    verses.map((verse) => {
      const entries = ai?.verses?.[verse.verseId];
      const english = Array.isArray(entries)
        ? entries
            .filter((entry: AiTranslationEntry) => entry?.type === 'pss' && entry.translation_text)
            .map((entry) => entry.translation_text)
            .join(' ')
        : '';
      return {
        ...verse,
        translation: { ...verse.translation, ai: { ss: english } },
      };
    }),
  );
}

// The body is normalised rather than trusted: a partial/garbled response would
// otherwise crash the page on `.map()`. Each helper keeps only the items that
// carry what the UI reads, with strings coerced to '' rather than dropped.

const str = (value: unknown): string => (typeof value === 'string' ? value : '');

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function toRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    : [];
}

function toProgression(value: unknown): ExplainProgressionStep[] {
  return toRecords(value)
    .map((item) => ({ heading: str(item.heading), text: str(item.text) }))
    .filter((step) => step.heading || step.text);
}

function toPassages(value: unknown): ExplainedPassage[] {
  return toRecords(value)
    .map((item) => ({ gurmukhi: toStringArray(item.gurmukhi), explanation: str(item.explanation) }))
    .filter((passage) => passage.gurmukhi.length || passage.explanation);
}

function toKeyTerms(value: unknown): ExplainKeyTerm[] {
  return toRecords(value)
    .map((item) => ({ term: str(item.term), meaning: str(item.meaning) }))
    .filter((entry) => entry.term && entry.meaning);
}

const PRACTICE_KINDS: ExplainPracticeKind[] = ['notice', 'remember', 'practice'];

function toPractices(value: unknown): ExplainPractice[] {
  return toRecords(value)
    .filter(
      (item): item is { kind: ExplainPracticeKind; text: string } =>
        PRACTICE_KINDS.includes(item.kind as ExplainPracticeKind) && typeof item.text === 'string',
    )
    .map(({ kind, text }) => ({ kind, text }))
    .filter((practice) => practice.text);
}

function toInterpretations(value: unknown): ExplainInterpretation[] {
  return toRecords(value)
    .map((item) => ({
      source: str(item.source),
      // Only an http(s) link is rendered as one — anything else is shown as
      // text, so a garbled url can't become a javascript: href.
      url: /^https?:\/\//iu.test(str(item.url)) ? str(item.url) : '',
      verse: str(item.verse),
      kind: item.kind === 'grammatical' ? ('grammatical' as const) : ('substantive' as const),
      sahib_singh_reading: str(item.sahib_singh_reading),
      other_reading: str(item.other_reading),
      difference: str(item.difference),
      effect_on_meaning: str(item.effect_on_meaning),
    }))
    .filter((entry) => entry.source && (entry.other_reading || entry.difference));
}

/** A body from the endpoint (or the cache) shaped into a ShabadExplanation. */
export function toShabadExplanation(data: unknown): ShabadExplanation {
  const body = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  return {
    teaching: str(body.teaching),
    progression: toProgression(body.progression),
    passages: toPassages(body.passages),
    key_terms: toKeyTerms(body.key_terms),
    living_this_teaching: toPractices(body.living_this_teaching),
    other_interpretations: toInterpretations(body.other_interpretations),
    one_thought: str(body.one_thought),
  };
}

/**
 * Ask the endpoint to explain a Shabad. `mode` is who the explanation is
 * written for (the reader's persona choice, see khalis-ai-preferences); the
 * endpoint answers a mode it has no prompt for yet with a problem, surfaced
 * below like any other failure.
 */
export async function fetchShabadExplanation(
  shabadId: number,
  verses: ExplainVerseInput[],
  signal?: AbortSignal,
  mode: ExplainMode = DEFAULT_EXPLAIN_MODE,
): Promise<ShabadExplanation> {
  const res = await fetch(`${BASE}/explain`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ shabadId, mode, verses }),
    signal,
  });

  if (!res.ok) {
    // The backend answers failures with RFC 7807 problem+json
    // ({ title, detail, code, ... }). Surface its wording rather than a bare
    // status code, so a validation rejection is legible in the UI instead of
    // only in devtools.
    const problem = await res.json().catch(() => null);
    const message = problem?.detail || problem?.title;
    throw new Error(message ? `${message} (${res.status})` : `explain request failed: ${res.status}`);
  }

  return toShabadExplanation(await res.json());
}
