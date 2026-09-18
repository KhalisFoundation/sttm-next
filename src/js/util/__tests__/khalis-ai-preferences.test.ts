import { renderHook, act } from '@testing-library/react';

import {
  readExplainMode,
  readKhalisAiPersona,
  setExplainMode,
  setKhalisAiPersona,
  useExplainMode,
  useKhalisAiPersona,
} from '../khalis-ai-preferences';

describe('khalis-ai preferences', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('defaults the chat persona and the explain mode', () => {
    expect(readKhalisAiPersona()).toBe('default');
    expect(readExplainMode()).toBe('normal');
  });

  it('keeps a choice across reads', () => {
    setKhalisAiPersona('child');
    setExplainMode('expert');
    expect(readKhalisAiPersona()).toBe('child');
    expect(readExplainMode()).toBe('expert');
  });

  it('falls back to the default on a value it does not know', () => {
    window.localStorage.setItem('khalis-ai:persona', 'scholar');
    window.localStorage.setItem('khalis-ai:explain-mode', 'teen');
    expect(readKhalisAiPersona()).toBe('default');
    expect(readExplainMode()).toBe('normal');
  });

  it('shows every subscribed control the choice the moment one changes it', () => {
    const first = renderHook(() => useKhalisAiPersona());
    const second = renderHook(() => useKhalisAiPersona());
    expect(first.result.current[0]).toBe('default');

    act(() => first.result.current[1]('new_to_sikhi'));
    expect(first.result.current[0]).toBe('new_to_sikhi');
    expect(second.result.current[0]).toBe('new_to_sikhi');
    expect(readKhalisAiPersona()).toBe('new_to_sikhi');
  });

  it('does the same for the explain mode', () => {
    const { result } = renderHook(() => useExplainMode());
    act(() => result.current[1]('kids'));
    expect(result.current[0]).toBe('kids');
    expect(readExplainMode()).toBe('kids');
  });
});
