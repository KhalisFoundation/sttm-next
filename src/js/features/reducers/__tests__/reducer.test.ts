import reducer from '../index';
import {
  SET_FONT_SIZE,
  SET_ONLINE_MODE,
  SET_FULLSCREEN_MODE,
  TOGGLE_TRANSLATION_OPTIONS,
  TOGGLE_DARK_MODE,
} from '@/features/actions';
import { LOCAL_STORAGE_KEY_FOR_FONT_SIZE } from '@/constants';
import type { UnknownAction } from '@reduxjs/toolkit';
import type { LegacyState } from '../initial-state';
import { createLegacyTestStore } from '../legacy-test-store';

/**
 * Reducer unit tests. The reducer only computes state; the localStorage writes
 * and analytics run from the store's side-effects middleware, so tests about
 * them dispatch through `createLegacyTestStore`. `saveToLocalStorage` and the
 * analytics `clickEvent` both defer through requestAnimationFrame, so we run
 * rAF synchronously and stub the `ga` global (same setup as
 * immersive-reading.test.ts) to keep side-effects observable and error-free.
 */
const ga = jest.fn();

// The reducer with a partial state, as these tests use it.
const reduce = (state: object, action: UnknownAction) =>
  reducer(state as LegacyState, action) as LegacyState & Record<string, unknown>;

beforeAll(() => {
  (global as unknown as { ga: jest.Mock }).ga = ga;
  jest
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation((cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
});

beforeEach(() => {
  ga.mockClear();
  localStorage.clear();
});

describe('reducer — SET_* setters', () => {
  it('applies the payload without touching other fields or mutating the input', () => {
    const state = { online: true, sentinel: 'keep' };
    const next = reduce(state, { type: SET_ONLINE_MODE, payload: false });

    expect(next.online).toBe(false);
    expect(next.sentinel).toBe('keep');
    // immutability: a new object, input untouched
    expect(next).not.toBe(state);
    expect(state.online).toBe(true);
  });

  it('sets fullScreenMode from the payload', () => {
    const next = reduce({ fullScreenMode: false }, {
      type: SET_FULLSCREEN_MODE,
      payload: true,
    });
    expect(next.fullScreenMode).toBe(true);
  });
});

describe('reducer — TOGGLE_* actions', () => {
  it('flips showTranslationOptions both directions', () => {
    expect(
      reduce({ showTranslationOptions: false }, { type: TOGGLE_TRANSLATION_OPTIONS })
        .showTranslationOptions,
    ).toBe(true);
    expect(
      reduce({ showTranslationOptions: true }, { type: TOGGLE_TRANSLATION_OPTIONS })
        .showTranslationOptions,
    ).toBe(false);
  });

  it('TOGGLE_DARK_MODE bumps the theme-toggle nonce (incl. from an undefined start)', () => {
    expect(reduce({ themeToggleNonce: 4 }, { type: TOGGLE_DARK_MODE }).themeToggleNonce).toBe(5);
    expect(reduce({}, { type: TOGGLE_DARK_MODE }).themeToggleNonce).toBe(1);
  });
});

describe('reducer — SET_FONT_SIZE (parseFloat + persist + early-return)', () => {
  it('parses the payload to a number and persists the raw string', () => {
    const store = createLegacyTestStore({ fontSize: 1.0 });
    store.dispatch({ type: SET_FONT_SIZE, payload: '1.5' });
    expect(store.getState().fontSize).toBe(1.5);
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_FONT_SIZE)).toBe('1.5');
  });

  it('returns the same state reference (no-op) when the size is unchanged', () => {
    const state = { fontSize: 1.5 };
    const next = reduce(state, { type: SET_FONT_SIZE, payload: '1.5' });
    expect(next).toBe(state);

    const store = createLegacyTestStore(state);
    store.dispatch({ type: SET_FONT_SIZE, payload: '1.5' });
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_FONT_SIZE)).toBeNull();
  });
});

describe('reducer — unknown action', () => {
  it('returns the same state reference for an unhandled action type', () => {
    const state = { anything: 1 };
    expect(reduce(state, { type: 'SOME_UNHANDLED_ACTION' })).toBe(state);
  });
});
