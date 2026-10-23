import { renderHook, act } from '@testing-library/react';

const mockAskTurn = jest.fn();
const mockResetKhalisAiSession = jest.fn();

jest.mock('@/util/khalis-ai-api', () => ({
  askTurn: (...args: unknown[]) => mockAskTurn(...args),
  regenerateTurn: jest.fn(),
  resetKhalisAiSession: () => mockResetKhalisAiSession(),
  KhalisAiQuotaError: class KhalisAiQuotaError extends Error {},
}));

jest.mock('@/util/khalis-ai-ids', () => ({
  banidbVerseIdFromEvidenceId: jest.fn(),
  toBanidbShabadId: (id: string) => id,
  toKhalisShabadId: (id: string) => id,
}));

import { normaliseStoredTurn, useKhalisAiConversation } from '../use-khalis-ai-turn';

// Every question is served by the new Khalis AI and dispatched immediately. The
// daily limit is enforced server-side (see khalis-ai-quota) for logged-in and
// anonymous users alike, so the client never gates a turn.
describe('useKhalisAiConversation — dispatch', () => {
  beforeEach(() => {
    mockAskTurn.mockClear();
    mockResetKhalisAiSession.mockClear();
    window.localStorage.clear();
  });

  it('start() dispatches the turn to the new AI', () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => {
      result.current.start('what is peace?');
    });
    expect(result.current.turns[0]).toMatchObject({
      question: 'what is peace?',
      status: 'loading',
    });
    expect(mockAskTurn).toHaveBeenCalledTimes(1);
  });

  it('ask() dispatches every follow-up (no client-side gate)', () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => {
      result.current.ask('what is peace?');
    });
    act(() => {
      result.current.ask('and what about suffering?');
    });
    expect(result.current.turns).toHaveLength(2);
    expect(result.current.turns.every((t) => t.status === 'loading')).toBe(true);
    expect(mockAskTurn).toHaveBeenCalledTimes(2);
  });

  it('reset() clears the thread and drops the session', () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => {
      result.current.start('what is peace?');
    });
    act(() => {
      result.current.reset();
    });
    expect(result.current.turns).toHaveLength(0);
    expect(mockResetKhalisAiSession).toHaveBeenCalled();
  });

  it('start() replaces the thread with the newest question', () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => {
      result.current.start('first question');
    });
    act(() => {
      result.current.start('second question');
    });
    expect(result.current.turns).toHaveLength(1);
    expect(result.current.turns[0].question).toBe('second question');
    expect(mockAskTurn).toHaveBeenCalledTimes(2);
  });
});

// An anonymous visitor's thread and a logged-in user's thread must never share
// storage. Both login and logout redirect through SSO (a full reload), so the
// thread is cleared at hydration when its stored auth stamp no longer matches
// the current login state.
describe('useKhalisAiConversation — clears the thread on login/logout', () => {
  const STORAGE_KEY = 'khalis-ai:conversation';
  const AUTH_KEY = 'khalis-ai:conversation-auth';
  const TOKEN_KEY = '__khalis_auth_token__';
  const storedThread = [
    { id: 't1', question: 'q', answer: 'a', status: 'answered' },
  ];

  beforeEach(() => {
    mockResetKhalisAiSession.mockClear();
    window.localStorage.clear();
  });

  it('restores the thread when the login state is unchanged (stamp matches)', () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(storedThread));
    window.localStorage.setItem(AUTH_KEY, 'out'); // saved logged-out; no token now → 'out'
    const { result } = renderHook(() => useKhalisAiConversation());
    expect(result.current.turns).toHaveLength(1);
    expect(mockResetKhalisAiSession).not.toHaveBeenCalled();
  });

  it('clears the thread + resets the session when the user has since logged IN', () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(storedThread));
    window.localStorage.setItem(AUTH_KEY, 'out'); // anonymous thread
    window.localStorage.setItem(TOKEN_KEY, 'tok'); // now logged in → 'in'
    const { result } = renderHook(() => useKhalisAiConversation());
    expect(result.current.turns).toHaveLength(0);
    expect(mockResetKhalisAiSession).toHaveBeenCalled();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('[]');
    expect(window.localStorage.getItem(AUTH_KEY)).toBe('in');
  });

  it('clears the thread when the user has since logged OUT', () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(storedThread));
    window.localStorage.setItem(AUTH_KEY, 'in'); // logged-in thread; no token now → 'out'
    const { result } = renderHook(() => useKhalisAiConversation());
    expect(result.current.turns).toHaveLength(0);
    expect(mockResetKhalisAiSession).toHaveBeenCalled();
  });

  it('grandfathers a thread saved before the stamp existed (no clear, re-stamps)', () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(storedThread));
    // no AUTH_KEY set
    const { result } = renderHook(() => useKhalisAiConversation());
    expect(result.current.turns).toHaveLength(1);
    expect(mockResetKhalisAiSession).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(AUTH_KEY)).toBe('out');
  });
});

describe('normaliseStoredTurn', () => {
  const base = { id: 't1', question: 'what is hukam?', status: 'answered' };

  it('rebuilds a saved turn with every field checked', () => {
    const turn = normaliseStoredTurn({
      ...base,
      answer: 'Hukam is…',
      selectedShabadId: 7, // saved as a number once; used to crash `.split`
      relatedShabadIds: ['12', 13, null],
      groundedVerseIds: ['5', 6, 'x'],
      relatedVerseIds: { '12': 99, '13': 'abc', '14': null },
      thinking: [{ label: 'Searching', stage: 'searching' }, 'junk', { label: 5 }],
      supportResources: { notice: 'nope' },
      quota: { limit: 5, remaining: 1, resetsAt: 1 },
    });
    expect(turn).toMatchObject({
      id: 't1',
      question: 'what is hukam?',
      status: 'answered',
      answer: 'Hukam is…',
      selectedShabadId: '7',
      relatedShabadIds: ['12', '13'],
      groundedVerseIds: [5, 6],
      relatedVerseIds: { '12': '99', '13': 'abc' },
      thinking: [{ label: 'Searching', stage: 'searching' }],
      quota: { limit: 5, remaining: 1, resetsAt: 1 },
    });
    expect(turn?.supportResources).toBeUndefined();
  });

  it('drops turns that cannot be shown', () => {
    expect(normaliseStoredTurn(null)).toBeNull();
    expect(normaliseStoredTurn({ ...base, question: { text: 'x' } })).toBeNull();
    expect(normaliseStoredTurn({ ...base, status: 'loading' })).toBeNull();
    expect(normaliseStoredTurn({ ...base, id: 5 })).toBeNull();
    expect(normaliseStoredTurn({ ...base, explanation: { summary: 'old shape' } })).toBeNull();
  });
});
