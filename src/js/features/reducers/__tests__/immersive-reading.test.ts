import reducer from '../index';
import { TOGGLE_IMMERSIVE_READING } from '@/features/actions';
import { LOCAL_STORAGE_KEY_FOR_IMMERSIVE_READING } from '@/constants';
import type { UnknownAction } from '@reduxjs/toolkit';
import type { LegacyState } from '../initial-state';
import { createLegacyTestStore } from '../legacy-test-store';

// The reducer only computes state; the store's side-effects middleware saves
// and reports, so those tests dispatch through createLegacyTestStore.
// Post-GA4 the toggle reports through gtag (window.gtag('event', name, params))
// rather than the legacy `ga('send', ...)` global. Stub gtag and run rAF
// synchronously so the persistence/side-effects are observable within the test.
const gtag = jest.fn();

beforeAll(() => {
  (window as unknown as { gtag: jest.Mock }).gtag = gtag;
  jest
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation((cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
});

beforeEach(() => {
  gtag.mockClear();
  localStorage.clear();
});

// The reducer with a partial state, as these tests use it.
const reduce = (state: object, action: UnknownAction) =>
  reducer(state as LegacyState, action) as LegacyState & Record<string, unknown>;

const toggle = (state: { immersiveReading: boolean }) =>
  reduce(state, { type: TOGGLE_IMMERSIVE_READING });

const toggleInStore = (state: { immersiveReading: boolean }) => {
  const store = createLegacyTestStore(state);
  store.dispatch({ type: TOGGLE_IMMERSIVE_READING });
  return store.getState();
};

describe('reducer: TOGGLE_IMMERSIVE_READING', () => {
  it('flips immersiveReading from false to true', () => {
    const next = toggle({ immersiveReading: false });
    expect(next.immersiveReading).toBe(true);
  });

  it('flips immersiveReading from true to false', () => {
    const next = toggle({ immersiveReading: true });
    expect(next.immersiveReading).toBe(false);
  });

  it('does not mutate the incoming state', () => {
    const state = { immersiveReading: false };
    toggle(state);
    expect(state.immersiveReading).toBe(false);
  });

  it('preserves the rest of the state', () => {
    const next = reduce(
      { immersiveReading: false, larivaar: true, fontSize: 24 },
      { type: TOGGLE_IMMERSIVE_READING }
    );
    expect(next).toMatchObject({ larivaar: true, fontSize: 24, immersiveReading: true });
  });

  it('persists the new value to localStorage', () => {
    toggleInStore({ immersiveReading: false });
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_IMMERSIVE_READING)).toBe('true');

    toggleInStore({ immersiveReading: true });
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_IMMERSIVE_READING)).toBe('false');
  });

  it('reports the toggle to analytics', () => {
    toggleInStore({ immersiveReading: false });
    expect(gtag).toHaveBeenCalledWith(
      'event',
      TOGGLE_IMMERSIVE_READING,
      expect.objectContaining({ event_label: '1' })
    );
  });
});
