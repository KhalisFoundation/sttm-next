import { renderHook, act, waitFor } from '@testing-library/react';

const mockAskTurn = jest.fn();
const mockFindShabads = jest.fn();
const mockRouteMessage = jest.fn();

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
jest.mock('@/util/route-api', () => ({
  routeMessage: (...args: unknown[]) => mockRouteMessage(...args),
}));

import { isFindTurn, useKhalisAiConversation } from '../use-khalis-ai-turn';

const TOKEN_KEY = '__khalis_auth_token__';
const FOUND = [{ shabadId: '906', verseId: '11825' }];

describe('useKhalisAiConversation — routing plain messages to /find', () => {
  beforeEach(() => {
    // The chat backend never settles here: these tests only care whether it
    // was asked.
    mockAskTurn.mockReset().mockImplementation(() => new Promise(() => {}));
    mockFindShabads.mockReset().mockResolvedValue({ shabads: FOUND, answer: null });
    mockRouteMessage.mockReset();
    window.localStorage.clear();
    window.localStorage.setItem(TOKEN_KEY, 'test-token');
  });

  it('answers a search for a Shabad with /find results', async () => {
    mockRouteMessage.mockResolvedValue({ route: 'find', query: 'tu thakur tum peh ardas' });
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('can you find tu thakur tum peh ardas'));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));

    expect(mockRouteMessage).toHaveBeenCalledWith('can you find tu thakur tum peh ardas', expect.anything());
    expect(mockFindShabads).toHaveBeenCalledWith('tu thakur tum peh ardas', expect.anything());
    expect(mockAskTurn).not.toHaveBeenCalled();
    const turn = result.current.turns[0];
    expect(turn).toMatchObject({
      question: 'can you find tu thakur tum peh ardas',
      routedToFind: true,
      foundShabads: FOUND,
      selectedShabadId: '906',
    });
    expect(isFindTurn(turn)).toBe(true);
  });

  it('sends a question to the chat backend as before', async () => {
    mockRouteMessage.mockResolvedValue({ route: 'ask' });
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('What does Gurbani say about ego?'));
    await waitFor(() => expect(mockAskTurn).toHaveBeenCalled());
    expect(mockFindShabads).not.toHaveBeenCalled();
    expect(result.current.turns[0].routedToFind).toBeUndefined();
  });

  it('answers the message after all when the routed find matches nothing', async () => {
    mockRouteMessage.mockResolvedValue({ route: 'find', query: 'shabad about patience' });
    mockFindShabads.mockResolvedValue({ shabads: [], answer: null });
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('shabad about patience'));
    await waitFor(() => expect(mockAskTurn).toHaveBeenCalled());
    expect(result.current.turns[0]).toMatchObject({ routedToFind: false, status: 'loading' });
  });

  it('answers a routed find as a question when the reader asks for that', async () => {
    mockRouteMessage.mockResolvedValue({ route: 'find', query: 'so purakh niranjan' });
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.start('so purakh niranjan'));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
    const id = result.current.turns[0].id;

    act(() => result.current.answerInstead(id));
    await waitFor(() => expect(mockAskTurn).toHaveBeenCalled());
    const turn = result.current.turns[0];
    expect(turn).toMatchObject({ id, question: 'so purakh niranjan', status: 'loading' });
    expect(turn.routedToFind).toBeUndefined();
    expect(turn.foundShabads).toBeUndefined();
    // Not routed a second time.
    expect(mockRouteMessage).toHaveBeenCalledTimes(1);
  });

  it('routes a signed-out reader too', async () => {
    window.localStorage.removeItem(TOKEN_KEY);
    mockRouteMessage.mockResolvedValue({ route: 'find', query: 'tu thakur tum peh ardas' });
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('tu thakur tum peh ardas'));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
    expect(mockRouteMessage).toHaveBeenCalled();
    expect(mockFindShabads).toHaveBeenCalledWith('tu thakur tum peh ardas', expect.anything());
  });

  it('leaves typed commands to their own handlers', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.ask('/find ttpp'));
    await waitFor(() => expect(result.current.turns[0].status).toBe('answered'));
    expect(mockRouteMessage).not.toHaveBeenCalled();
    expect(result.current.turns[0].routedToFind).toBeUndefined();
  });
});
