// Client for the Khalis AI "annotate this Shabad" endpoint (Term Annotations):
// the phrases in Prof Sahib Singh's English (full `pss` and short
// `pss_simple`) that a reader can't read as plain English, each with a brief
// explanation for a popover.
//
// Reached through the same-origin proxy at /api/khalis-ai/* (see
// app/api/khalis-ai/[...path]/route.ts), which prefixes `/api/khalis-ai/v1/`,
// so the path here is just `annotate`.

const BASE = '/api/khalis-ai';

export type AnnotatedTermKind =
  | 'preserved_term'
  | 'preserved_phrase'
  | 'word'
  | 'month'
  | 'metaphor'
  | 'anthropomorphism';

export interface TermOccurrence {
  start: number;
  end: number;
  /** The underlined text, as written in the English. */
  text: string;
  termId: string;
}

export interface AnnotatedVerse {
  verseId: number;
  /** The English the backend annotated, which the page's translation is matched against. */
  english: { pss?: string; pss_simple?: string };
  occurrences: { pss: TermOccurrence[]; pss_simple: TermOccurrence[] };
}

export type TermSourceKind =
  | 'pss_padarth'
  | 'pss_meaning'
  | 'pss_context'
  | 'giani_harbans_singh'
  | 'other_teeka'
  | 'mahan_kosh';

/** Part of a text, as UTF-16 offsets into it. */
export interface TextRange {
  start: number;
  end: number;
}

/** What the explanation rests on, in the source's own words: an excerpt, or a teeka's whole text for a verse. */
export interface TermSource {
  kind: TermSourceKind;
  text: string;
  /** The parts of a whole teeka's `text` that explain the phrase, in order. */
  highlights?: TextRange[];
  /** Who wrote it, such as "Faridkot Teeka", when the backend says. */
  author?: string;
  /** The verse the quote is about, when the backend names it; often not the phrase's own. */
  verseId?: number;
  /** That verse's Gurmukhi. */
  verse?: string;
}

/** Another meaning a phrase can have in its verse, for "Learn more". */
export interface AlternativeMeaning {
  explanation: string;
  sources: TermSource[];
}

export interface AnnotatedTerm {
  label: string;
  kind: AnnotatedTermKind;
  explanation: string;
  /** The Gurmukhi behind the term, when known. */
  gurmukhi?: string;
  sources: TermSource[];
  /**
   * `inferred` when no source says what it means and the explanation was worked
   * out by AI, which the page says.
   */
  basis?: 'sourced' | 'inferred';
  /** For an image of the Divine: its other possible meanings here, best first, after `explanation`. */
  more?: AlternativeMeaning[];
}

export interface ShabadAnnotations {
  shabadId: string;
  verses: AnnotatedVerse[];
  terms: Record<string, AnnotatedTerm>;
}

const KINDS: AnnotatedTermKind[] = [
  'preserved_term',
  'preserved_phrase',
  'word',
  'month',
  'metaphor',
  'anthropomorphism',
];

const SOURCE_KINDS: TermSourceKind[] = [
  'pss_padarth',
  'pss_meaning',
  'pss_context',
  'giani_harbans_singh',
  'other_teeka',
  'mahan_kosh',
];

const str = (value: unknown): string => (typeof value === 'string' ? value : '');

const records = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    : [];

function toOccurrences(value: unknown, known: (termId: string) => boolean): TermOccurrence[] {
  return records(value)
    .map((item) => ({
      start: Number(item.start),
      end: Number(item.end),
      text: str(item.text),
      termId: str(item.termId),
    }))
    .filter((item) => item.text && known(item.termId) && Number.isInteger(item.start) && item.end > item.start);
}

// Only ranges inside the text, in order; one that overlaps an earlier one is dropped.
function toHighlights(value: unknown, text: string): TextRange[] {
  const highlights: TextRange[] = [];
  records(value)
    .map((item) => ({ start: Number(item.start), end: Number(item.end) }))
    .filter(
      ({ start, end }) =>
        Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end > start && end <= text.length,
    )
    .sort((a, b) => a.start - b.start)
    .forEach((range) => {
      if (range.start >= (highlights.at(-1)?.end ?? 0)) highlights.push(range);
    });
  return highlights;
}

function toSources(value: unknown): TermSource[] {
  return records(value)
    .filter((source) => SOURCE_KINDS.includes(source.kind as TermSourceKind) && str(source.text))
    .map((source) => ({ source, highlights: toHighlights(source.highlights, str(source.text)) }))
    .map(({ source, highlights }) => ({
      kind: source.kind as TermSourceKind,
      text: str(source.text),
      ...(highlights.length > 0 ? { highlights } : {}),
      ...(str(source.author) ? { author: str(source.author) } : {}),
      ...(Number.isInteger(source.verseId) ? { verseId: source.verseId as number } : {}),
      ...(str(source.verse) ? { verse: str(source.verse) } : {}),
    }));
}

// The body is normalised rather than trusted: an occurrence whose term is
// missing, or a garbled field, is dropped instead of breaking the page.
export function toShabadAnnotations(body: unknown): ShabadAnnotations {
  const raw = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const terms: Record<string, AnnotatedTerm> = {};
  const rawTerms = raw.terms && typeof raw.terms === 'object' ? (raw.terms as Record<string, unknown>) : {};
  for (const [id, value] of Object.entries(rawTerms)) {
    if (!value || typeof value !== 'object') continue;
    const term = value as Record<string, unknown>;
    const kind = KINDS.includes(term.kind as AnnotatedTermKind) ? (term.kind as AnnotatedTermKind) : 'word';
    if (str(term.label) && str(term.explanation)) {
      const more = records(term.more)
        .filter((meaning) => str(meaning.explanation))
        .map((meaning) => ({ explanation: str(meaning.explanation), sources: toSources(meaning.sources) }));
      terms[id] = {
        label: str(term.label),
        kind,
        explanation: str(term.explanation),
        ...(str(term.gurmukhi) ? { gurmukhi: str(term.gurmukhi) } : {}),
        sources: toSources(term.sources),
        ...(term.basis === 'sourced' || term.basis === 'inferred' ? { basis: term.basis } : {}),
        ...(more.length > 0 ? { more } : {}),
      };
    }
  }
  const known = (termId: string) => !!terms[termId];
  const verses = records(raw.verses).map((verse) => {
    const english = (verse.english && typeof verse.english === 'object' ? verse.english : {}) as Record<string, unknown>;
    const occurrences = (verse.occurrences && typeof verse.occurrences === 'object'
      ? verse.occurrences
      : {}) as Record<string, unknown>;
    return {
      verseId: Number(verse.verseId),
      english: {
        ...(str(english.pss) ? { pss: str(english.pss) } : {}),
        ...(str(english.pss_simple) ? { pss_simple: str(english.pss_simple) } : {}),
      },
      occurrences: {
        pss: toOccurrences(occurrences.pss, known),
        pss_simple: toOccurrences(occurrences.pss_simple, known),
      },
    };
  });
  return { shabadId: str(raw.shabadId), verses, terms };
}

/**
 * The Shabad's annotations, or null when the backend can't annotate it (an
 * unknown shabad, or a source it reads is down): the page then shows no
 * underlines.
 */
export async function fetchShabadAnnotations(
  shabadId: number | string,
  signal?: AbortSignal,
): Promise<ShabadAnnotations | null> {
  const response = await fetch(`${BASE}/annotate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ shabadId: String(shabadId) }),
    signal,
  });
  return response.ok ? toShabadAnnotations(await response.json()) : null;
}
