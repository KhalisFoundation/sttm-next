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

/** A quoted excerpt the explanation rests on, in the source's own words. */
export interface TermSource {
  kind: TermSourceKind;
  text: string;
}

export interface AnnotatedTerm {
  label: string;
  kind: AnnotatedTermKind;
  explanation: string;
  /** The Gurmukhi behind the term, when known. */
  gurmukhi?: string;
  sources: TermSource[];
  /**
   * For a phrase explained for this Shabad: `inferred` when no source says what
   * it means and the explanation was worked out by AI, which the page says.
   */
  basis?: 'sourced' | 'inferred';
}

/** A phrase found in the Shabad whose explanation is still being written. */
export interface PendingTerm {
  label: string;
  kind: AnnotatedTermKind;
  gurmukhi?: string;
}

export interface ShabadAnnotations {
  shabadId: string;
  verses: AnnotatedVerse[];
  terms: Record<string, AnnotatedTerm>;
  /** Underlined already, explanation still to come. */
  pending: Record<string, PendingTerm>;
}

/**
 * Where a Shabad's annotations are: `listing` before anything arrives,
 * `identifying` with the listed Terms shown while phrases are found,
 * `explaining` with the phrases underlined and their explanations pending,
 * then `done`, or `failed` with the listed Terms alone.
 */
export type AnnotationPhase = 'listing' | 'identifying' | 'explaining' | 'done' | 'failed';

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
      const sources = records(term.sources)
        .filter((source) => SOURCE_KINDS.includes(source.kind as TermSourceKind) && str(source.text))
        .map((source) => ({ kind: source.kind as TermSourceKind, text: str(source.text) }));
      terms[id] = {
        label: str(term.label),
        kind,
        explanation: str(term.explanation),
        ...(str(term.gurmukhi) ? { gurmukhi: str(term.gurmukhi) } : {}),
        sources,
        ...(term.basis === 'sourced' || term.basis === 'inferred' ? { basis: term.basis } : {}),
      };
    }
  }
  const pending: Record<string, PendingTerm> = {};
  const rawPending = raw.pending && typeof raw.pending === 'object' ? (raw.pending as Record<string, unknown>) : {};
  for (const [id, value] of Object.entries(rawPending)) {
    if (!value || typeof value !== 'object' || terms[id]) continue;
    const term = value as Record<string, unknown>;
    if (!str(term.label)) continue;
    pending[id] = {
      label: str(term.label),
      kind: KINDS.includes(term.kind as AnnotatedTermKind) ? (term.kind as AnnotatedTermKind) : 'word',
      ...(str(term.gurmukhi) ? { gurmukhi: str(term.gurmukhi) } : {}),
    };
  }
  const known = (termId: string) => !!terms[termId] || !!pending[termId];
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
  return { shabadId: str(raw.shabadId), verses, terms, pending };
}

/** The annotations without the phrases still pending, for when no explanation will come for them. */
export function settled(annotations: ShabadAnnotations): ShabadAnnotations {
  const verses = annotations.verses.map((verse) => ({
    ...verse,
    occurrences: {
      pss: verse.occurrences.pss.filter((item) => annotations.terms[item.termId]),
      pss_simple: verse.occurrences.pss_simple.filter((item) => annotations.terms[item.termId]),
    },
  }));
  return { ...annotations, verses, pending: {} };
}

const STREAM_TYPE = 'application/x-ndjson';

// What a stream event means for the page.
function eventUpdate(event: unknown): { annotations: ShabadAnnotations; phase: AnnotationPhase } | undefined {
  if (!event || typeof event !== 'object') return undefined;
  const { type, stage, annotations } = event as Record<string, unknown>;
  const parsed = toShabadAnnotations(annotations);
  if (type === 'progress' && stage === 'listed') return { annotations: parsed, phase: 'identifying' };
  if (type === 'progress' && stage === 'identified') return { annotations: parsed, phase: 'explaining' };
  if (type === 'complete') return { annotations: settled(parsed), phase: 'done' };
  if (type === 'failed') return { annotations: settled(parsed), phase: 'failed' };
  return undefined;
}

/**
 * Streams the Shabad's annotations as the backend finds them: the listed
 * Terms first, then the phrases with their explanations pending, then the
 * explanations. `onUpdate` gets the whole state each time. Resolves once the
 * stream ends; a backend that can't annotate the Shabad (unknown or too long,
 * the model unavailable) gives one `failed` update with no annotations, and
 * the page shows no underlines.
 */
export async function streamShabadAnnotations(
  shabadId: number | string,
  onUpdate: (annotations: ShabadAnnotations | null, phase: AnnotationPhase) => void,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(`${BASE}/annotate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: `${STREAM_TYPE}, application/json` },
    body: JSON.stringify({ shabadId: String(shabadId) }),
    signal,
  });
  if (!response.ok) {
    onUpdate(null, 'failed');
    return;
  }
  // A backend that doesn't stream answers the final JSON.
  if (!response.headers.get('content-type')?.includes(STREAM_TYPE) || !response.body) {
    onUpdate(settled(toShabadAnnotations(await response.json())), 'done');
    return;
  }

  let last: ShabadAnnotations | null = null;
  let finished = false;
  const handle = (line: string) => {
    if (!line.trim()) return;
    let event: unknown;
    try {
      event = JSON.parse(line);
    } catch {
      return;
    }
    const update = eventUpdate(event);
    if (!update) return;
    last = update.annotations;
    finished = update.phase === 'done' || update.phase === 'failed';
    onUpdate(update.annotations, update.phase);
  };
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    lines.forEach(handle);
  }
  handle(buffer + decoder.decode());
  // Cut off before the end: keep what's explained, drop what's pending.
  if (!finished) onUpdate(last ? settled(last) : null, 'failed');
}
