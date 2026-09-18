import { cacheExplanation, readCachedExplanation } from '../explain-cache';
import { EXPLANATION } from '../test-fixtures/explain';

describe('explain cache', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns null for a shabad that has not been explained', () => {
    expect(readCachedExplanation(189)).toBeNull();
  });

  it('round-trips an explanation by shabad id', () => {
    cacheExplanation(189, EXPLANATION);
    expect(readCachedExplanation(189)).toEqual(EXPLANATION);
    expect(readCachedExplanation('189')).toEqual(EXPLANATION);
  });

  it('keeps each mode apart, with the normal one where it always was', () => {
    const kids = { ...EXPLANATION, teaching: 'For kids.' };
    cacheExplanation(189, EXPLANATION);
    cacheExplanation(189, kids, 'kids');
    expect(readCachedExplanation(189, 'normal')).toEqual(EXPLANATION);
    expect(readCachedExplanation(189, 'kids')).toEqual(kids);
    expect(readCachedExplanation(189, 'expert')).toBeNull();
    // The normal entry keeps the bare id as its key, so what was cached before
    // modes existed is still found.
    const store = JSON.parse(window.localStorage.getItem('khalis-ai:explanations:v2') ?? '{}');
    expect(Object.keys(store).sort()).toEqual(['189', '189:kids']);
  });

  it('keeps only the most recent entries', () => {
    let now = 1000;
    jest.spyOn(Date, 'now').mockImplementation(() => (now += 1));
    for (let id = 1; id <= 25; id += 1) cacheExplanation(id, EXPLANATION);
    expect(readCachedExplanation(1)).toBeNull();
    expect(readCachedExplanation(5)).toBeNull();
    expect(readCachedExplanation(6)).toEqual(EXPLANATION);
    expect(readCachedExplanation(25)).toEqual(EXPLANATION);
    jest.restoreAllMocks();
  });

  it('ignores an entry cached under the old response shape', () => {
    window.localStorage.setItem(
      'khalis-ai:explanations:v2',
      JSON.stringify({
        189: { explanation: { summary: 'old', verses: [], key_takeaways: [] }, savedAt: 1 },
      }),
    );
    expect(readCachedExplanation(189)).toBeNull();
  });

  it('survives a garbled store', () => {
    window.localStorage.setItem('khalis-ai:explanations:v2', '[not json');
    expect(readCachedExplanation(189)).toBeNull();
    cacheExplanation(189, EXPLANATION);
    expect(readCachedExplanation(189)).toEqual(EXPLANATION);
  });
});
