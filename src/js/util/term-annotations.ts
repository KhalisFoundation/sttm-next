import type { ShabadAnnotations, TermOccurrence } from './annotate-api';

// Matching the backend's annotations to the translations on the page. The
// page renders Prof Sahib Singh's English itself (from /api/ai-translations),
// so a translation block is recognised by its text, and each underline is
// found again in that text: the page's copy can differ from the backend's in
// whitespace (it joins Sodh entries with a trailing space), which would shift
// raw offsets.

/** One underline in a block's text: offsets into that block's own text. */
interface PlacedOccurrence {
  start: number;
  end: number;
  termId: string;
}

export function normalizeEnglish(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Every annotated English text (both variants of every verse), by its
 * normalised text, with the underlines in it. A text shown for two verses
 * keeps the first verse's underlines.
 */
export function annotationIndex(annotations: ShabadAnnotations): Map<string, TermOccurrence[]> {
  const index = new Map<string, TermOccurrence[]>();
  for (const verse of annotations.verses) {
    for (const variant of ['pss', 'pss_simple'] as const) {
      const english = verse.english[variant];
      const occurrences = verse.occurrences[variant];
      if (!english || occurrences.length === 0) continue;
      const key = normalizeEnglish(english);
      if (key && !index.has(key)) index.set(key, occurrences);
    }
  }
  return index;
}

const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) =>
  a.start < b.end && b.start < a.end;

/**
 * Where each occurrence sits in `text`: at its own offsets when the text
 * there is what was annotated, otherwise at the first place its text appears
 * that no other underline has taken. An occurrence that can't be found is
 * left out.
 */
export function placeOccurrences(text: string, occurrences: readonly TermOccurrence[]): PlacedOccurrence[] {
  const placed: PlacedOccurrence[] = [];
  for (const occurrence of occurrences) {
    let span: PlacedOccurrence | undefined;
    if (text.slice(occurrence.start, occurrence.end) === occurrence.text) {
      const candidate = { start: occurrence.start, end: occurrence.end, termId: occurrence.termId };
      if (!placed.some((other) => overlaps(other, candidate))) span = candidate;
    }
    for (let from = 0; span === undefined; ) {
      const start = text.indexOf(occurrence.text, from);
      if (start < 0) break;
      const candidate = { start, end: start + occurrence.text.length, termId: occurrence.termId };
      if (!placed.some((other) => overlaps(other, candidate))) span = candidate;
      from = start + 1;
    }
    if (span) placed.push(span);
  }
  return placed.sort((a, b) => a.start - b.start);
}
