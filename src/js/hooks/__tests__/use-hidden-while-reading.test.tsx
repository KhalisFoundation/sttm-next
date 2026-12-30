import { act, fireEvent, renderHook } from '@testing-library/react';
import { useHiddenWhileReading } from '../use-hidden-while-reading';

const scrollTo = (y: number) => {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true, writable: true });
  act(() => { window.dispatchEvent(new Event('scroll')); });
};

describe('useHiddenWhileReading', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true, writable: true });
  });

  it('hides on the way down and shows on the way up', () => {
    const { result } = renderHook(() => useHiddenWhileReading());
    expect(result.current).toBe(false);
    scrollTo(300);
    expect(result.current).toBe(true);
    scrollTo(250);
    expect(result.current).toBe(false);
  });

  it('shows on a tap, then hides again on the next scroll down', () => {
    const { result } = renderHook(() => useHiddenWhileReading());
    scrollTo(300);
    fireEvent.pointerUp(document.body);
    expect(result.current).toBe(false);
    scrollTo(400);
    expect(result.current).toBe(true);
  });

  it('stays shown near the top and ignores tiny scrolls', () => {
    const { result } = renderHook(() => useHiddenWhileReading());
    scrollTo(60);
    expect(result.current).toBe(false);
    scrollTo(64);
    expect(result.current).toBe(false);
  });
});
