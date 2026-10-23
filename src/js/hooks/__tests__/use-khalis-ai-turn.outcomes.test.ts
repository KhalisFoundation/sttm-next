import { renderHook, act } from '@testing-library/react';

import type { TurnEvent } from '@/util/khalis-ai-api';

// Captures the onEvent callback so a whole turn's event sequence can be driven
// through the hook the way the SSE stream would.
let emitEvent: (event: TurnEvent) => void = () => {};
const mockAskTurn = jest.fn(
  (_question: string, onEvent: (event: TurnEvent) => void) => {
    emitEvent = onEvent;
    return new Promise<void>(() => {}); // stays open; the test drives the events
  },
);

jest.mock('@/util/khalis-ai-api', () => ({
  askTurn: (...args: unknown[]) =>
    (mockAskTurn as unknown as (...a: unknown[]) => unknown)(...args),
  regenerateTurn: jest.fn(),
  resetKhalisAiSession: jest.fn(),
  KhalisAiQuotaError: class KhalisAiQuotaError extends Error {},
}));

jest.mock('@/util/khalis-ai-ids', () => ({
  banidbVerseIdFromEvidenceId: () => null,
  toBanidbShabadId: (id: string) => id,
  toKhalisShabadId: (id: string) => id,
}));

import { useKhalisAiConversation } from '../use-khalis-ai-turn';

const event = (type: string, data: Record<string, unknown>): TurnEvent => ({
  type,
  data,
  emittedAt: '2026-09-09T10:00:00.000Z',
  eventId: `${type}-1`,
  sequence: 1,
});

const support = {
  detection: 'structured_safety',
  explicitLocale: null,
  notice: {
    heading: 'You are not alone',
    immediateDanger: 'If you are in immediate danger, call your local emergency number.',
    professionalHelp: 'Talking to someone can help.',
  },
  resources: [{ id: 'r1', label: 'Call a helpline', action: 'tel:+1234' }],
  resourceVersion: 'v1',
};

describe('useKhalisAiConversation — refusal, error and support outcomes', () => {
  beforeEach(() => {
    mockAskTurn.mockClear();
    window.localStorage.clear();
  });

  it('keeps the refusal code and message so the UI can say why', () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.start('what is the weather?'));
    act(() => {
      emitEvent(
        event('terminal', {
          outcome: 'refusal',
          code: 'OUT_OF_SCOPE',
          message: 'Ask a spiritual question.',
          turnId: 't1',
          turnVersion: 1,
        }),
      );
    });
    expect(result.current.turns[0]).toMatchObject({
      status: 'refused',
      code: 'OUT_OF_SCOPE',
      message: 'Ask a spiritual question.',
    });
  });

  it('keeps the error code and whether it is retryable', () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.start('what is peace?'));
    act(() => {
      emitEvent(
        event('terminal', {
          outcome: 'error',
          code: 'PROVIDER_UNAVAILABLE',
          retryable: true,
          message: 'A required provider is temporarily unavailable.',
        }),
      );
    });
    expect(result.current.turns[0]).toMatchObject({
      status: 'error',
      code: 'PROVIDER_UNAVAILABLE',
      retryable: true,
    });
  });

  it('attaches crisis support to the turn and keeps it once the answer lands', () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.start('I feel hopeless'));
    act(() => {
      emitEvent(event('support_resources', { ...support, turnId: 't1', turnVersion: 1 }));
    });
    // Support is a notice, not a refusal — the turn is still running.
    expect(result.current.turns[0].status).toBe('loading');
    expect(result.current.turns[0].supportResources).toMatchObject(support);

    act(() => {
      emitEvent(
        event('terminal', {
          outcome: 'answer_complete',
          answer: { text: 'Gurbani says…' },
          selectedShabad: { shabadId: 's1' },
          turnId: 't1',
          turnVersion: 1,
        }),
      );
    });
    expect(result.current.turns[0].status).toBe('answered');
    expect(result.current.turns[0].supportResources).toMatchObject(support);
  });
});

describe('a stream that ends without a terminal event', () => {
  it('ends the turn as an error instead of loading forever', async () => {
    mockAskTurn.mockImplementationOnce(async () => {
      // The backend closed the connection after a progress event only.
    });
    const { result } = renderHook(() => useKhalisAiConversation());
    await act(async () => {
      result.current.start('what is peace?');
    });
    expect(result.current.turns[0].status).toBe('error');
  });
});
