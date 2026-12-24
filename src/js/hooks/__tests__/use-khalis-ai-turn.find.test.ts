import { renderHook, act, waitFor } from '@testing-library/react';

const mockAskTurn = jest.fn();
const mockFindShabads = jest.fn();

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
jest.mock('@/util/find-api', () => ({
  findShabads: (...args: unknown[]) => mockFindShabads(...args),
}));

import {
  FIND_NO_MATCH_MESSAGE,
  INVALID_FIND_COMMAND,
  isFindTurn,
  parseFindCommand,
  useKhalisAiConversation,
} from '../use-khalis-ai-turn';

const TOKEN_KEY = '__khalis_auth_token__';
const FOUND = [
  { shabadId: '906', verseId: '11825' },
  { shabadId: '10267', verseId: null },
];

describe('useKhalisAiConversation — /find turns', () => {
  beforeEach(() => {
    mockAskTurn.mockClear();
    mockFindShabads.mockReset().mockResolvedValue({ shabads: FOUND, answer: null });
    window.localStorage.clear();
    window.localStorage.setItem(TOKEN_KEY, 'test-token');
  });

  it('searches for a signed-out reader too', async () => {
    window.localStorage.removeItem(TOKEN_KEY);
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('/find tu thakur tum peh ardas'));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
    expect(mockFindShabads).toHaveBeenCalledWith('tu thakur tum peh ardas', expect.anything());
    expect(mockAskTurn).not.toHaveBeenCalled();
  });

  it('searches the find endpoint with the description, never the chat backend', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('/find  tu thakur tum peh ardas '));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
    expect(mockFindShabads).toHaveBeenCalledWith('tu thakur tum peh ardas', expect.anything());
    expect(mockAskTurn).not.toHaveBeenCalled();
  });

  it('carries the matches, and opens the best one with its line highlighted', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('/find tu thakur'));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
    expect(result.current.turns[0]).toMatchObject({
      foundShabads: FOUND,
      selectedShabadId: '906',
      groundedVerseId: 11825,
      groundedVerseIds: [11825],
    });
  });

  it('keeps the answer sentence of a find that asked about the Shabad', async () => {
    const answer = 'This Shabad is in Raag Gauree. It is by Guru Arjan Dev Ji and on Ang 268 of Sri Guru Granth Sahib Ji.';
    mockFindShabads.mockResolvedValue({ shabads: FOUND, answer });
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('/find what raag is tu thakur tum peh ardas in'));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
    expect(result.current.turns[0]).toMatchObject({
      findAnswer: answer,
      foundShabads: FOUND,
      selectedShabadId: '906',
    });
  });

  it('ends as no match, with a hint, when nothing matched', async () => {
    mockFindShabads.mockResolvedValue({ shabads: [], answer: null });
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('/find something nobody wrote'));
    await waitFor(() => expect(result.current.turns[0].status).toBe('no_match'));
    expect(result.current.turns[0]).toMatchObject({
      message: FIND_NO_MATCH_MESSAGE,
      selectedShabadId: null,
    });
  });

  it('surfaces a failure as an error turn', async () => {
    mockFindShabads.mockRejectedValue(new Error('The find service is unavailable (503)'));
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('/find tu thakur'));
    await waitFor(() => expect(result.current.turns[0].status).toBe('error'));
    expect(result.current.turns[0].message).toBe('The find service is unavailable (503)');
  });

  it('answers a bare /find with how to use it, without searching', () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('/find'));
    expect(result.current.turns[0]).toMatchObject({
      status: 'error',
      code: INVALID_FIND_COMMAND,
      message: expect.stringMatching(/type \/find followed by/iu),
    });
    expect(mockFindShabads).not.toHaveBeenCalled();
  });

  it('starts a fresh thread with a find', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('/find first'));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
    act(() => result.current.start('/find second'));
    expect(result.current.turns).toHaveLength(1);
    expect(result.current.turns[0].question).toBe('/find second');
  });
});

describe('parseFindCommand', () => {
  it.each([
    ['/find tu thakur', { query: 'tu thakur' }],
    ['/FIND ਤੂ ਠਾਕੁਰੁ', { query: 'ਤੂ ਠਾਕੁਰੁ' }],
    ['  /find   ang 268  ', { query: 'ang 268' }],
    ['/find', { invalid: true }],
    ['/find   ', { invalid: true }],
    ['/finding a shabad', null],
    ['find tu thakur', null],
    ['/explain 23', null],
  ])('%j → %j', (question, expected) => {
    expect(parseFindCommand(question)).toEqual(expected);
  });

  it('tells a find turn apart from other questions', () => {
    expect(isFindTurn({ question: '/find tu thakur' })).toBe(true);
    expect(isFindTurn({ question: '/finding' })).toBe(false);
    expect(isFindTurn({ question: 'how do I find peace?' })).toBe(false);
  });
});
