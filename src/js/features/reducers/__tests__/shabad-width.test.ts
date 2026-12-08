import reducer from '../index';
import { SET_SHABAD_WIDTH } from '@/features/actions';
import { LOCAL_STORAGE_KEY_FOR_SHABAD_WIDTH } from '@/constants';

// saveToLocalStorage defers through rAF; run it synchronously so the stored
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

const setWidth = (payload: unknown, state = { shabadWidth: 'compact' }) =>
  reducer(state, { type: SET_SHABAD_WIDTH, payload });

describe('reducer: SET_SHABAD_WIDTH', () => {
  it.each(['compact', 'wide', 'full'])('sets the shabad width to %s', (width) => {
    expect(setWidth(width).shabadWidth).toBe(width);
  });

  it('persists the width to localStorage', () => {
    setWidth('full');
    expect(localStorage.getItem(LOCAL_STORAGE_KEY_FOR_SHABAD_WIDTH)).toBe('full');
  });

  it('falls back to compact for an unknown width', () => {
    expect(setWidth('huge', { shabadWidth: 'wide' }).shabadWidth).toBe('compact');
  });

  it('preserves the rest of the state', () => {
    const next = reducer(
      { shabadWidth: 'compact', centerAlignGurbani: true, fontSize: 24 },
      { type: SET_SHABAD_WIDTH, payload: 'wide' }
    );
    expect(next).toMatchObject({ centerAlignGurbani: true, fontSize: 24, shabadWidth: 'wide' });
  });
});
