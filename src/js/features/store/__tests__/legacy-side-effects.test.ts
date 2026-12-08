import store from '..';
import { SET_FONT_SIZE, TOGGLE_IMMERSIVE_READING } from '@/features/actions';
import {
  LOCAL_STORAGE_KEY_FOR_FONT_SIZE,
  LOCAL_STORAGE_KEY_FOR_IMMERSIVE_READING,
} from '@/constants';

// The legacy settings are saved by the store's side-effects middleware, not by
// the reducer, so these go through the real app store. saveToLocalStorage and
// analytics defer through rAF; run it synchronously.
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
});

describe('app store: legacy settings', () => {
  it('saves a toggled setting to localStorage and reports it', () => {
    const before = store.getState().immersiveReading;
    store.dispatch({ type: TOGGLE_IMMERSIVE_READING });

    expect(store.getState().immersiveReading).toBe(!before);
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_IMMERSIVE_READING)).toBe(String(!before));
    expect(gtag).toHaveBeenCalledWith(
      'event',
      TOGGLE_IMMERSIVE_READING,
      expect.objectContaining({ event_label: before ? '0' : '1' }),
    );
  });

  it('saves the raw font size only when the size changes', () => {
    store.dispatch({ type: SET_FONT_SIZE, payload: '31' });
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_FONT_SIZE)).toBe('31');

    localStorage.removeItem(LOCAL_STORAGE_KEY_FOR_FONT_SIZE);
    store.dispatch({ type: SET_FONT_SIZE, payload: '31' });
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_FONT_SIZE)).toBeNull();
  });
});
