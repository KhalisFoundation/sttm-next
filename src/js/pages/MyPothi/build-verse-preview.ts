// Builds a one-line preview from a shabad/bani verse array — the opening
// verses' unicode text, stitched together. The preview is meant to *continue*
// past the row's title: the title is already the first line (for shabads), so
// if the leading verse duplicates it we drop that verse and start from the
// next. When the first verse doesn't match the title (e.g. banis, whose title
// is the bani name) we keep it and show from the first verse. Always unicode:
// the gurmukhi field is Akhar-encoded and needs a special font to read.

// How many verses to stitch into the preview line (it's shown on one line and
// ellipsised, so this is just an upper bound on what's stored).
const PREVIEW_VERSE_COUNT = 12;

// Hard cap on the stored snippet — kept under the server's 500-char preview
// limit so a long shabad line can never make the sync PUT fail validation.
const MAX_PREVIEW_CHARS = 480;

type VerseText = { unicode?: string };
export type RawVerse = {
  // Shabad verses hold the text at `verse.unicode`; bani verses wrap it one
  // level deeper at `verse.verse.unicode`. Deepest first.
  verse?: VerseText & { verse?: VerseText };
  unicode?: string;
  mangalPosition?: string | null;
};

const lineText = (v: RawVerse): string =>
  (v.verse?.verse?.unicode ?? v.verse?.unicode ?? v.unicode ?? '').trim();

export const buildVersePreview = (
  verses: RawVerse[],
  title?: string,
): string => {
  const lines = (Array.isArray(verses) ? verses : [])
    .filter((v) => v?.mangalPosition !== 'above')
    .map(lineText)
    .filter(Boolean);

  // Skip a leading verse that just repeats the title so the preview reads as a
  // continuation rather than echoing it.
  const start = title && lines[0] === title.trim() ? 1 : 0;

  return lines
    .slice(start, start + PREVIEW_VERSE_COUNT)
    .join('  ')
    .slice(0, MAX_PREVIEW_CHARS)
    .trim();
};

// Pulls the verse array out of the various shabad/bani API response shapes.
export const versesFromResponse = (data: unknown): RawVerse[] => {
  const d = data as {
    verses?: unknown;
    page?: unknown;
    shabads?: { verses?: unknown }[];
  };
  if (Array.isArray(d?.verses)) return d.verses as RawVerse[];
  // Ang responses hold the verses under `page` instead of `verses`.
  if (Array.isArray(d?.page)) return d.page as RawVerse[];
  if (Array.isArray(d?.shabads?.[0]?.verses)) {
    return d.shabads![0].verses as RawVerse[];
  }
  return [];
};
