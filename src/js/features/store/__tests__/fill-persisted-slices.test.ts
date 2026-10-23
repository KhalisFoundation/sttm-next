import { fillPersistedSlices } from '..';

describe('fillPersistedSlices', () => {
  it('fills fields a saved slice is missing from the current initial state', () => {
    const filled = fillPersistedSlices({ search: { searchTabIndex: 1 }, _persist: { version: 0, rehydrated: true } }) as Record<string, Record<string, unknown>>;
    expect(filled.search.searchTabIndex).toBe(1);
    // Every other field of the search slice is present with its default.
    expect(Object.keys(filled.search).length).toBeGreaterThan(1);
  });

  it('replaces junk where a slice object should be', () => {
    const filled = fillPersistedSlices({ shortcuts: 'nope' as unknown as object }) as Record<string, unknown>;
    expect(typeof filled.shortcuts).toBe('object');
  });

  it('leaves nothing-saved alone', () => {
    expect(fillPersistedSlices(undefined)).toBeUndefined();
  });
});
