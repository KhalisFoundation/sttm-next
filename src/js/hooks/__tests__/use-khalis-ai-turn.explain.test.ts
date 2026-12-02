import { renderHook, act, waitFor } from '@testing-library/react';

const mockAskTurn = jest.fn();
const mockFetchExplanation = jest.fn();

jest.mock('@/util/khalis-ai-api', () => ({
  askTurn: (...args: unknown[]) => mockAskTurn(...args),
  regenerateTurn: jest.fn(),
  resetKhalisAiSession: jest.fn(),
  KhalisAiQuotaError: class KhalisAiQuotaError extends Error {},
}));
jest.mock('@/util/khalis-ai-ids', () => ({
  banidbVerseIdFromEvidenceId: jest.fn(),
  toBanidbShabadId: (id: string) => id,
  toKhalisShabadId: (id: string) => id,
}));
jest.mock('@/util/explain-api', () => ({
  // The cache normalises through the real shaper; only the requests are mocked.
  toShabadExplanation: jest.requireActual('@/util/explain-api').toShabadExplanation,
  fetchShabadExplanation: (...args: unknown[]) => mockFetchExplanation(...args),
  ShabadNotFoundError: class ShabadNotFoundError extends Error {},
}));

import { ShabadNotFoundError } from '@/util/explain-api';
import { readCachedExplanation } from '@/util/explain-cache';
import { EXPLANATION } from '@/util/test-fixtures/explain';
import {
  INVALID_EXPLAIN_COMMAND,
  LOGIN_REQUIRED,
  NO_OPEN_SHABAD_MESSAGE,
  SHABAD_NOT_FOUND,
  parseExplainCommand,
  useKhalisAiConversation,
} from '../use-khalis-ai-turn';

const TOKEN_KEY = '__khalis_auth_token__';

describe('useKhalisAiConversation — /explain turns', () => {
  beforeEach(() => {
    mockAskTurn.mockClear();
    mockFetchExplanation.mockReset().mockResolvedValue(EXPLANATION);
    // Settled turns are persisted, and the hook rehydrates them on mount — so
    // without this each test would start with the previous test's thread.
    window.localStorage.clear();
    // Explaining is for signed-in users; the signed-out cases clear this.
    window.localStorage.setItem(TOKEN_KEY, 'test-token');
  });

  describe('signed out', () => {
    beforeEach(() => window.localStorage.removeItem(TOKEN_KEY));

    it('asks the reader to sign in instead of explaining', () => {
      const { result } = renderHook(() => useKhalisAiConversation());
      act(() => result.current.explain(189));
      expect(result.current.turns[0]).toMatchObject({
        question: '/explain 189',
        status: 'error',
        code: LOGIN_REQUIRED,
        message: expect.stringMatching(/sign in/iu),
      });
      expect(mockFetchExplanation).not.toHaveBeenCalled();
    });

    it('gates a typed command the same way, without fetching the shabad', () => {
      const { result } = renderHook(() => useKhalisAiConversation());
      act(() => result.current.ask('/explain 23'));
      expect(result.current.turns[0]).toMatchObject({ status: 'error', code: LOGIN_REQUIRED });
      expect(mockFetchExplanation).not.toHaveBeenCalled();
      expect(mockAskTurn).not.toHaveBeenCalled();
    });
  });

  it('posts the slash command as the user message', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.explain(189));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
    expect(result.current.turns[0].question).toBe('/explain 189');
  });

  it('answers from the explain endpoint, never the chat backend', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.explain(189));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
    expect(mockFetchExplanation).toHaveBeenCalledWith(189, expect.anything());
    expect(mockAskTurn).not.toHaveBeenCalled();
  });

  it('carries the explanation on the turn for the chat to render', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.explain(189));
    await waitFor(() => expect(result.current.turns[0].explanation).toEqual(EXPLANATION));
  });

  it('caches the explanation for the /explain/<shabadId> article page', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.explain(189));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
    expect(readCachedExplanation(189)).toEqual(EXPLANATION);
  });

  it('appends to an existing thread rather than replacing it', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('What is seva?'));
    act(() => result.current.explain(189));
    await waitFor(() => expect(result.current.turns).toHaveLength(2));
    expect(result.current.turns[0].question).toBe('What is seva?');
    expect(result.current.turns[1].question).toBe('/explain 189');
  });

  it('keeps the id in the question but shows the verse given for it', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.explain(189, 'ਸਭਨਾ ਮਰਣਾ ਆਇਆ ॥'));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
    expect(result.current.turns[0]).toMatchObject({
      question: '/explain 189',
      explainVerse: 'ਸਭਨਾ ਮਰਣਾ ਆਇਆ ॥',
    });
    expect(mockFetchExplanation).toHaveBeenCalledWith(189, expect.anything());
  });

  it('surfaces a failure as an error turn carrying the reason', async () => {
    mockFetchExplanation.mockRejectedValue(new Error('The request is invalid (400)'));
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.explain(189));
    await waitFor(() => expect(result.current.turns[0].status).toBe('error'));
    expect(result.current.turns[0].message).toBe('The request is invalid (400)');
  });

  describe('typed as a command', () => {
    it('explains the shabad with that id', async () => {
      const { result } = renderHook(() => useKhalisAiConversation());
      act(() => result.current.ask('/explain 23'));
      await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
      expect(mockFetchExplanation).toHaveBeenCalledWith(23, expect.anything());
      expect(mockAskTurn).not.toHaveBeenCalled();
      expect(result.current.turns[0]).toMatchObject({
        question: '/explain 23',
        explanation: EXPLANATION,
        // So the reading pane follows it like an answered question.
        selectedShabadId: '23',
      });
    });

    it('says the shabad was not found when there is no such id', async () => {
      mockFetchExplanation.mockRejectedValue(new ShabadNotFoundError(99999999));
      const { result } = renderHook(() => useKhalisAiConversation());
      act(() => result.current.ask('/explain 99999999'));
      await waitFor(() => expect(result.current.turns[0].status).toBe('error'));
      expect(result.current.turns[0]).toMatchObject({
        code: SHABAD_NOT_FOUND,
        message: 'No shabad with ID 99999999 was found. Check the number and try again.',
      });
    });

    it('rejects a command with no usable id without asking the backend', () => {
      const { result } = renderHook(() => useKhalisAiConversation());
      act(() => result.current.ask('/explain abc'));
      expect(result.current.turns[0]).toMatchObject({
        status: 'error',
        code: INVALID_EXPLAIN_COMMAND,
      });
      expect(mockFetchExplanation).not.toHaveBeenCalled();
      expect(mockAskTurn).not.toHaveBeenCalled();
    });

    it('explains the open shabad, shown by its verse, when no id is given', async () => {
      const currentShabad = () => ({ shabadId: 2267, verse: 'ਸਭਨਾ ਮਰਣਾ ਆਇਆ ॥' });
      const { result } = renderHook(() => useKhalisAiConversation({ currentShabad }));
      act(() => result.current.ask('/explain'));
      await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
      expect(mockFetchExplanation).toHaveBeenCalledWith(2267, expect.anything());
      expect(mockAskTurn).not.toHaveBeenCalled();
      expect(result.current.turns[0]).toMatchObject({
        question: '/explain 2267',
        explainVerse: 'ਸਭਨਾ ਮਰਣਾ ਆਇਆ ॥',
        selectedShabadId: '2267',
      });
    });

    it('says to open a shabad when no id is given and none is open', () => {
      const { result } = renderHook(() =>
        useKhalisAiConversation({ currentShabad: () => null }),
      );
      act(() => result.current.ask('/explain '));
      expect(result.current.turns[0]).toMatchObject({
        question: '/explain',
        status: 'error',
        code: INVALID_EXPLAIN_COMMAND,
        message: NO_OPEN_SHABAD_MESSAGE,
      });
      expect(mockFetchExplanation).not.toHaveBeenCalled();
      expect(mockAskTurn).not.toHaveBeenCalled();
    });

    it('shows a typed id by its verse when it is the open shabad', async () => {
      const currentShabad = () => ({ shabadId: 23, verse: 'ਸਭਨਾ ਮਰਣਾ ਆਇਆ ॥' });
      const { result } = renderHook(() => useKhalisAiConversation({ currentShabad }));
      act(() => result.current.ask('/explain 23'));
      await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
      expect(mockFetchExplanation).toHaveBeenCalledWith(23, expect.anything());
      expect(result.current.turns[0]).toMatchObject({
        question: '/explain 23',
        explainVerse: 'ਸਭਨਾ ਮਰਣਾ ਆਇਆ ॥',
      });
    });

    it('shows a typed id for another shabad as typed', async () => {
      const currentShabad = () => ({ shabadId: 2267, verse: 'ਸਭਨਾ ਮਰਣਾ ਆਇਆ ॥' });
      const { result } = renderHook(() => useKhalisAiConversation({ currentShabad }));
      act(() => result.current.ask('/explain 23'));
      await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
      expect(mockFetchExplanation).toHaveBeenCalledWith(23, expect.anything());
      expect(result.current.turns[0].question).toBe('/explain 23');
      expect(result.current.turns[0].explainVerse).toBeUndefined();
    });

    it('begins a fresh thread when the command starts a chat', async () => {
      const { result } = renderHook(() => useKhalisAiConversation());
      act(() => result.current.ask('What is seva?'));
      act(() => result.current.start('/explain 23'));
      await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
      expect(result.current.turns).toHaveLength(1);
      expect(result.current.turns[0].question).toBe('/explain 23');
    });
  });
});

describe('parseExplainCommand', () => {
  it('reads the id, forgiving case and spacing', () => {
    expect(parseExplainCommand('/explain 23')).toEqual({ shabadId: 23 });
    expect(parseExplainCommand('  /Explain   23 ')).toEqual({ shabadId: 23 });
  });

  it('takes a bare command to mean the shabad open on the page', () => {
    expect(parseExplainCommand('/explain')).toEqual({ current: true });
    expect(parseExplainCommand(' /Explain  ')).toEqual({ current: true });
  });

  it('flags a command with something other than a numeric id', () => {
    expect(parseExplainCommand('/explain abc')).toEqual({ invalid: true });
    expect(parseExplainCommand('/explain 23 please')).toEqual({ invalid: true });
  });

  it('leaves an ordinary question alone', () => {
    expect(parseExplainCommand('explain shabad 23')).toBeNull();
    expect(parseExplainCommand('What is seva?')).toBeNull();
  });
});

describe('useKhalisAiConversation — restoring saved /explain turns', () => {
  const saved = (explanation: unknown) => ({
    id: 'turn-1',
    question: '/explain 189',
    status: 'answered',
    explanation,
    selectedShabadId: '189',
  });

  const restore = (turn: unknown) => {
    window.localStorage.clear();
    window.localStorage.setItem(TOKEN_KEY, 'test-token');
    window.localStorage.setItem('khalis-ai:conversation', JSON.stringify([turn]));
    window.localStorage.setItem('khalis-ai:conversation-auth', 'in');
    return renderHook(() => useKhalisAiConversation());
  };

  it('restores an explanation saved in the current shape', async () => {
    const { result } = restore(saved(EXPLANATION));
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    expect(result.current.turns).toHaveLength(1);
    expect(result.current.turns[0].explanation?.teaching).toBe(EXPLANATION.teaching);
  });

  it('drops an explanation saved under the old shape instead of crashing on it', async () => {
    const { result } = restore(
      saved({ summary: 'old', verses: [], key_takeaways: [], daily_routine: [] }),
    );
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    expect(result.current.turns).toEqual([]);
  });
});
