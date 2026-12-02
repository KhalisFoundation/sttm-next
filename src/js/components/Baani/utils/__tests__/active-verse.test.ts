import type { GurbaniVerse } from '@/types/shabad';
import { getActiveVerseId } from '../active-verse';

const verses = [{ verseId: 11 }, { verseId: 12 }, { verseId: 13 }] as unknown as GurbaniVerse[];

describe('getActiveVerseId', () => {
  it('marks the first verse when nothing is highlighted', () => {
    expect(getActiveVerseId(verses)).toBe(11);
    expect(getActiveVerseId(verses, null)).toBe(11);
  });

  it('marks no verse when one is highlighted, so the first is not drawn too', () => {
    expect(getActiveVerseId(verses, 13)).toBeUndefined();
  });

  it('accepts the highlight as a string (from the URL)', () => {
    expect(getActiveVerseId(verses, '12')).toBeUndefined();
  });

  it('falls back to the first verse when the highlight is not in the list', () => {
    expect(getActiveVerseId(verses, 99)).toBe(11);
    expect(getActiveVerseId(verses, 'not-a-verse')).toBe(11);
  });

  it('has no active verse for an empty list', () => {
    expect(getActiveVerseId([], 12)).toBeUndefined();
  });
});
