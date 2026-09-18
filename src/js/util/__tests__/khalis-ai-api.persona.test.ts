import { TextDecoder } from 'util';

import { askTurn } from '../khalis-ai-api';
import { setKhalisAiPersona } from '../khalis-ai-preferences';

// jsdom has no TextDecoder; the stream reader needs one even for an empty stream.
Object.assign(global, { TextDecoder });

const response = (status: number, body: unknown = {}) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    json: () => Promise.resolve(body),
    // An already-closed stream: the turn ends without events.
    body: {
      getReader: () => ({
        read: () => Promise.resolve({ value: undefined, done: true }),
      }),
    },
  }) as unknown as Response;

describe('askTurn — persona', () => {
  const fetchMock = jest.fn();
  const turnCalls = () => fetchMock.mock.calls.filter(([url]) => url === '/api/khalis-ai/chat/turn');

  beforeEach(() => {
    window.localStorage.clear();
    fetchMock.mockReset().mockImplementation((url: string) => {
      if (url.endsWith('/sessions/csrf')) return Promise.resolve(response(200, { csrfToken: 'csrf-0' }));
      if (url.endsWith('/sessions')) return Promise.resolve(response(200, { csrfToken: 'csrf-1' }));
      return Promise.resolve(response(200));
    });
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it('leaves the default persona unsaid — it is the backend\'s own default', async () => {
    await askTurn('What is naam?', jest.fn());
    const body = JSON.parse(turnCalls()[0][1].body);
    expect(body).toMatchObject({ question: 'What is naam?' });
    expect(body).not.toHaveProperty('persona');
  });

  it('sends the persona the reader chose', async () => {
    setKhalisAiPersona('child');
    await askTurn('What is naam?', jest.fn());
    expect(JSON.parse(turnCalls()[0][1].body)).toMatchObject({
      question: 'What is naam?',
      persona: 'child',
    });
  });
});
