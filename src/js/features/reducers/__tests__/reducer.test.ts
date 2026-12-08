import reducer from '../index';
import {
  SET_FONT_SIZE,
  SET_ONLINE_MODE,
  SET_FULLSCREEN_MODE,
  TOGGLE_TRANSLATION_OPTIONS,
  TOGGLE_DARK_MODE,
} from '@/features/actions';
import { LOCAL_STORAGE_KEY_FOR_FONT_SIZE } from '@/constants';

/**
 * Reducer unit tests. `saveToLocalStorage` and the analytics `clickEvent` both
 * defer through requestAnimationFrame, so we run rAF synchronously and stub the
 * `ga` global (same setup as immersive-reading.test.ts) to keep side-effects
 * observable and error-free within the test.
 */
const ga = jest.fn();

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
    const next = reducer(state, { type: SET_ONLINE_MODE, payload: false });

    expect(next.online).toBe(false);
    expect(next.sentinel).toBe('keep');
    // immutability: a new object, input untouched
    expect(next).not.toBe(state);
    expect(state.online).toBe(true);
  });

  it('sets fullScreenMode from the payload', () => {
    const next = reducer({ fullScreenMode: false }, {
      type: SET_FULLSCREEN_MODE,
      payload: true,
    });
    expect(next.fullScreenMode).toBe(true);
  });
});

describe('reducer — TOGGLE_* actions', () => {
  it('flips showTranslationOptions both directions', () => {
    expect(
      reducer({ showTranslationOptions: false }, { type: TOGGLE_TRANSLATION_OPTIONS })
        .showTranslationOptions,
    ).toBe(true);
    expect(
      reducer({ showTranslationOptions: true }, { type: TOGGLE_TRANSLATION_OPTIONS })
        .showTranslationOptions,
    ).toBe(false);
  });

  it('TOGGLE_DARK_MODE bumps the theme-toggle nonce (incl. from an undefined start)', () => {
    expect(reducer({ themeToggleNonce: 4 }, { type: TOGGLE_DARK_MODE }).themeToggleNonce).toBe(5);
    expect(reducer({}, { type: TOGGLE_DARK_MODE }).themeToggleNonce).toBe(1);
  });
});

describe('reducer — SET_FONT_SIZE (parseFloat + persist + early-return)', () => {
  it('parses the payload to a number and persists the raw string', () => {
    const next = reducer({ fontSize: 1.0 }, { type: SET_FONT_SIZE, payload: '1.5' });
    expect(next.fontSize).toBe(1.5);
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_FONT_SIZE)).toBe('1.5');
  });

  it('returns the same state reference (no-op) when the size is unchanged', () => {
    const state = { fontSize: 1.5 };
    const next = reducer(state, { type: SET_FONT_SIZE, payload: '1.5' });
    expect(next).toBe(state);
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_FONT_SIZE)).toBeNull();
  });
});

describe('reducer — unknown action', () => {
  it('returns the same state reference for an unhandled action type', () => {
    const state = { anything: 1 };
    expect(reducer(state, { type: 'SOME_UNHANDLED_ACTION' })).toBe(state);
  });
});
