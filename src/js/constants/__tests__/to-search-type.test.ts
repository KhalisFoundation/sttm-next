import { toSearchType } from '../misc';
import { SEARCH_TYPES } from '../search-types';

describe('toSearchType', () => {
  it('accepts every known type, as a number or a string', () => {
    for (const type of Object.values(SEARCH_TYPES)) {
      expect(toSearchType(type, 9)).toBe(type);
      expect(toSearchType(String(type), 9)).toBe(type);
    }
  });

  it('falls back for anything else', () => {
    expect(toSearchType(42, 0)).toBe(0);
    expect(toSearchType(-1, 0)).toBe(0);
    expect(toSearchType('abc', 0)).toBe(0);
    expect(toSearchType(null, 3)).toBe(3);
    expect(toSearchType(undefined, 3)).toBe(3);
    expect(toSearchType(NaN, 3)).toBe(3);
  });
});
