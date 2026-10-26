import {
  getArrayFromLocalStorage,
  getBooleanFromLocalStorage,
  getNumberFromLocalStorage,
  getStringFromLocalStorage,
  readLocalStorage,
  removeLocalStorage,
  writeLocalStorage,
} from '..';

describe('localStorage helpers', () => {
  beforeEach(() => window.localStorage.clear());

  it('returns defaults for missing keys', () => {
    expect(getArrayFromLocalStorage('a', ['x'])).toEqual(['x']);
    expect(getBooleanFromLocalStorage('b', true)).toBe(true);
    expect(getNumberFromLocalStorage('n', 32)).toBe(32);
    expect(getStringFromLocalStorage('s', 'd')).toBe('d');
  });

  it('returns defaults for junk, and never writes', () => {
    window.localStorage.setItem('a', '{not json');
    window.localStorage.setItem('b', '"x"');
    window.localStorage.setItem('n', 'abc');
    window.localStorage.setItem('s', 'a b');
    expect(getArrayFromLocalStorage('a', ['x'])).toEqual(['x']);
    expect(getArrayFromLocalStorage('b', ['x'])).toEqual(['x']);
    expect(getNumberFromLocalStorage('n', 32)).toBe(32);
    expect(getStringFromLocalStorage('s', 'sttm', ['sttm', 'igurbani'])).toBe('sttm');
    expect(window.localStorage.getItem('a')).toBe('{not json');
  });

  it('keeps only items of the default item type in an array', () => {
    window.localStorage.setItem('a', '["en", 5, null, "pu"]');
    expect(getArrayFromLocalStorage('a', ['x'])).toEqual(['en', 'pu']);
  });

  it('reads valid values', () => {
    window.localStorage.setItem('a', '["en"]');
    window.localStorage.setItem('b', 'true');
    window.localStorage.setItem('n', '19.5');
    window.localStorage.setItem('s', 'igurbani');
    expect(getArrayFromLocalStorage('a', ['x'])).toEqual(['en']);
    expect(getBooleanFromLocalStorage('b')).toBe(true);
    expect(getNumberFromLocalStorage('n', 32)).toBe(19.5);
    expect(getStringFromLocalStorage('s', 'sttm', ['sttm', 'igurbani'])).toBe('igurbani');
  });

  it('survives storage that throws', () => {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'localStorage')!;
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    });
    try {
      expect(readLocalStorage('a')).toBeNull();
      expect(getArrayFromLocalStorage('a', ['x'])).toEqual(['x']);
      expect(getNumberFromLocalStorage('n', 32)).toBe(32);
      expect(writeLocalStorage('a', '1')).toBe(false);
      expect(() => removeLocalStorage('a')).not.toThrow();
    } finally {
      Object.defineProperty(window, 'localStorage', descriptor);
    }
  });
});
