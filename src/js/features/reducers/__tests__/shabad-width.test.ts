import reducer from '../index';
import { SET_SHABAD_WIDTH } from '@/features/actions';
import { LOCAL_STORAGE_KEY_FOR_SHABAD_WIDTH } from '@/constants';
import type { UnknownAction } from '@reduxjs/toolkit';
import type { LegacyState } from '../initial-state';
import { createLegacyTestStore } from '../legacy-test-store';

// The store's side-effects middleware saves the width, so the persistence test
// dispatches through createLegacyTestStore. saveToLocalStorage defers through rAF; run it synchronously so the stored
// value is observable within the test.
beforeAll(() => {
  jest
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation((cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
});

beforeEach(() => {
  localStorage.clear();
});

// The reducer with a partial state, as these tests use it.
const reduce = (state: object, action: UnknownAction) =>
  reducer(state as LegacyState, action) as LegacyState & Record<string, unknown>;

const setWidth = (payload: unknown, state = { shabadWidth: 'compact' }) =>
  reduce(state, { type: SET_SHABAD_WIDTH, payload });

describe('reducer: SET_SHABAD_WIDTH', () => {
  it.each(['compact', 'wide', 'full'])('sets the shabad width to %s', (width) => {
    expect(setWidth(width).shabadWidth).toBe(width);
  });

  it('persists the width to localStorage', () => {
    const store = createLegacyTestStore({ shabadWidth: 'compact' });
    store.dispatch({ type: SET_SHABAD_WIDTH, payload: 'full' });
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_SHABAD_WIDTH)).toBe('full');
  });

  it('falls back to compact for an unknown width', () => {
    expect(setWidth('huge', { shabadWidth: 'wide' }).shabadWidth).toBe('compact');
  });

  it('preserves the rest of the state', () => {
    const next = reduce(
      { shabadWidth: 'compact', centerAlignGurbani: true, fontSize: 24 },
      { type: SET_SHABAD_WIDTH, payload: 'wide' }
    );
    expect(next).toMatchObject({ centerAlignGurbani: true, fontSize: 24, shabadWidth: 'wide' });
  });
});
