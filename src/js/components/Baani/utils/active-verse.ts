import type { GurbaniVerse } from '@/types/shabad';
import { getVerseId } from '@/util';

// GurbaniVerseList marks verses in two different ways:
//  - `highlight`: the verse the reader was sent to (`?highlight=` from a search
//    result, a Pothi line or a shared link). Drawn with the gradient background
//    and left border, and scrolled to.
//  - `activeVerse`: the verse drawn in the accent colour and bold. STTM uses it
//    for the shabad's first verse, so a shabad opened without a particular line
//    leads with its opening line. (The library also puts the verse's ⋮ menu on
//    it, falling back to the first verse when it's unset.)
//
// The active verse only changes with the shabad: it's the first verse, except
// when a verse of this shabad is highlighted. Then it's unset, so the reader
// sees just the highlighted verse, not that one plus a bold first verse.
export const getActiveVerseId = (
  verses: GurbaniVerse[],
  highlight?: string | number | null,
): number | undefined => {
  if (!verses.length) return undefined;
  const highlightId = highlight == null ? NaN : parseInt(String(highlight), 10);
  const isHighlightShown =
    !Number.isNaN(highlightId) && verses.some((verse) => getVerseId(verse) === highlightId);
  return isHighlightShown ? undefined : getVerseId(verses[0]);
};
