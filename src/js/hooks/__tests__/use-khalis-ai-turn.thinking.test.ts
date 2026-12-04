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
jest.mock('@/util/route-api', () => ({
  // Routing precedes every plain message; these tests are about the answer.
  routeMessage: async () => ({ route: 'ask' }),
}));

import { useKhalisAiConversation } from '../use-khalis-ai-turn';

const progress = (
  stage: string,
  emittedAt: string,
  detail?: Record<string, unknown>,
): TurnEvent => ({
  type: 'progress',
  data: detail ? { stage, detail } : { stage },
  emittedAt,
  eventId: `${stage}-${emittedAt}`,
  sequence: 1,
});

describe('useKhalisAiConversation — thinking trail', () => {
  beforeEach(() => {
    mockAskTurn.mockClear();
    window.localStorage.clear();
  });

  it('starts a turn with an empty trail', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    await act(async () => {
      result.current.start('what is peace?');
    });
    expect(result.current.turns[0].thinking).toEqual([]);
  });

  it('builds the trail from the progress stream, closing each step in turn', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    await act(async () => {
      result.current.start('what is peace?');
    });

    act(() => {
      emitEvent(
        progress('rewriting', '2026-09-09T10:00:00.000Z', {
          canonicalQuestion: 'What does Gurbani say about peace?',
          intent: 'pastoral',
        }),
      );
    });
    act(() => {
      emitEvent(progress('searching', '2026-09-09T10:00:01.000Z', { candidateCount: 6 }));
    });

    const trail = result.current.turns[0].thinking;
    expect(trail.map((s) => s.stage)).toEqual(['rewriting', 'searching']);
    expect(trail[0].label).toBe('Understood the question');
    expect(trail[0].durationMs).toBe(1000);
    expect(trail[0].detail).toMatchObject({ intent: 'pastoral' });
    // The newest step is still running until something follows it.
    expect(trail[1].durationMs).toBeNull();
  });

  it('closes the last step when the answer lands, and keeps the trail after', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    await act(async () => {
      result.current.start('what is peace?');
    });
    act(() => {
      emitEvent(progress('generating', '2026-09-09T10:00:00.000Z'));
    });
    act(() => {
      emitEvent({
        type: 'terminal',
        data: {
          outcome: 'answer_complete',
          answer: { text: 'An answer.' },
          selectedShabad: { shabadId: '123' },
          turnId: 't1',
          turnVersion: 1,
        },
        emittedAt: '2026-09-09T10:00:02.500Z',
        eventId: 'terminal',
        sequence: 2,
      });
    });

    const turn = result.current.turns[0];
    expect(turn.status).toBe('answered');
    expect(turn.thinking).toHaveLength(1);
    expect(turn.thinking[0].durationMs).toBe(2500);
  });

  it('leaves the trail empty for an explain turn, which streams no progress', async () => {
    const { result } = renderHook(() => useKhalisAiConversation());
    act(() => result.current.explain(123, null));
    expect(result.current.turns[0].thinking).toEqual([]);
  });
});
