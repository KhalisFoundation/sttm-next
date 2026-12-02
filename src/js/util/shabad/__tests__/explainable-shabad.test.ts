import { explainableShabad, isSundarGutkaPath } from '../explainable-shabad';

const VERSES = [
  { verseId: 1, verse: { unicode: 'ੴ ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ ॥' } },
  { verseId: 2, verse: { unicode: 'ਸੋਰਠਿ ਮਹਲਾ ੧ ਘਰੁ ੧ ਚਉਪਦੇ ॥' } },
  { verseId: 3, verse: { unicode: 'ਸਭਨਾ ਮਰਣਾ ਆਇਆ ਵੇਛੋੜਾ ਸਭਨਾਹ ॥' } },
  { verseId: 4, verse: { unicode: 'ਪੁਛਹੁ ਜਾਇ ਸਿਆਣਿਆ ਆਗੈ ਮਿਲਣੁ ਕਿਨਾਹ ॥' } },
];

const shabad = (extra: Record<string, unknown> = {}) => ({
  type: 'shabad',
  info: { shabadId: 2267 },
  gurbani: VERSES,
  ...extra,
});

const open = { isSundarGutka: false };

describe('explainableShabad', () => {
  it('stands for the shabad by its first verse past the mangal and raag heading', () => {
    expect(explainableShabad(shabad(), open)).toEqual({
      shabadId: 2267,
      verse: 'ਸਭਨਾ ਮਰਣਾ ਆਇਆ ਵੇਛੋੜਾ ਸਭਨਾਹ ॥',
    });
  });

  it('uses the highlighted verse when there is one', () => {
    expect(explainableShabad(shabad({ highlight: '4' }), open)?.verse).toBe(
      'ਪੁਛਹੁ ਜਾਇ ਸਿਆਣਿਆ ਆਗੈ ਮਿਲਣੁ ਕਿਨਾਹ ॥',
    );
    // Even a heading, if that is the line the reader highlighted.
    expect(explainableShabad(shabad({ highlight: 2 }), open)?.verse).toBe(
      'ਸੋਰਠਿ ਮਹਲਾ ੧ ਘਰੁ ੧ ਚਉਪਦੇ ॥',
    );
  });

  it('falls back to the first verse when every line is a heading', () => {
    expect(explainableShabad(shabad({ gurbani: VERSES.slice(0, 2) }), open)?.verse).toBe(
      'ੴ ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ ॥',
    );
  });

  it('keeps the id without a verse when the verses carry no text', () => {
    expect(explainableShabad(shabad({ gurbani: [] }), open)).toEqual({
      shabadId: 2267,
      verse: null,
    });
  });

  it('has nothing to explain without a single shabad open', () => {
    expect(explainableShabad(null, open)).toBeNull();
    expect(explainableShabad(shabad({ info: {} }), open)).toBeNull();
    expect(explainableShabad(shabad({ type: 'ang' }), open)).toBeNull();
    expect(explainableShabad(shabad({ isMultiView: true }), open)).toBeNull();
    expect(explainableShabad(shabad(), { isSundarGutka: true })).toBeNull();
  });
});

describe('isSundarGutkaPath', () => {
  it('matches Sundar Gutka bani pages only', () => {
    expect(isSundarGutkaPath('/sundar-gutka/japji-sahib')).toBe(true);
    expect(isSundarGutkaPath('/shabad')).toBe(false);
    expect(isSundarGutkaPath(null)).toBe(false);
  });
});
