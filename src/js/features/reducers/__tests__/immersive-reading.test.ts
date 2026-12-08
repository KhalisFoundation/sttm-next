import reducer from '../index';
import { TOGGLE_IMMERSIVE_READING } from '@/features/actions';
import { LOCAL_STORAGE_KEY_FOR_IMMERSIVE_READING } from '@/constants';

// Post-GA4 the reducer reports through gtag (window.gtag('event', name, params))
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

const toggle = (state: { immersiveReading: boolean }) =>
  reducer(state, { type: TOGGLE_IMMERSIVE_READING });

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
    const next = reducer(
      { immersiveReading: false, larivaar: true, fontSize: 24 },
      { type: TOGGLE_IMMERSIVE_READING }
    );
    expect(next).toMatchObject({ larivaar: true, fontSize: 24, immersiveReading: true });
  });

  it('persists the new value to localStorage', () => {
    toggle({ immersiveReading: false });
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_IMMERSIVE_READING)).toBe('true');

    toggle({ immersiveReading: true });
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_IMMERSIVE_READING)).toBe('false');
  });

  it('reports the toggle to analytics', () => {
    toggle({ immersiveReading: false });
    expect(gtag).toHaveBeenCalledWith(
      'event',
      TOGGLE_IMMERSIVE_READING,
      expect.objectContaining({ event_label: '1' })
    );
  });
});
