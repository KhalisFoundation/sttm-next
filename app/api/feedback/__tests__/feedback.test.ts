/**
 * @jest-environment node
 */
// The review routes: who may call them, and that a failed save is not
// reported as saved.
import { NextRequest } from 'next/server';

process.env.SODH_API = 'https://sodh.example';
import { POST as submit } from '../route';
import { POST as lookup } from '../[shabadId]/route';

// An allowlisted origin in every environment.
const SITE = 'https://www.sikhitothemax.org';

const request = (url: string, body: unknown, origin: string | null = SITE) => {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (origin) headers.set('origin', origin);
  return new NextRequest(`${SITE}${url}`, { method: 'POST', headers, body: JSON.stringify(body) });
};

describe('feedback routes', () => {
  let sodh: jest.Mock;

  beforeEach(() => {
    sodh = jest.fn().mockResolvedValue(new Response('{"feedback":null}', { status: 200 }));
    (global as unknown as { fetch: unknown }).fetch = sodh;
  });

  it("looking up a review refuses another site's page", async () => {
    const res = await lookup(request('/api/feedback/1528', { email: 'a@b.c' }, 'https://evil.example'), {
      params: Promise.resolve({ shabadId: '1528' }),
    });
    expect(res.status).toBe(403);
    expect(sodh).not.toHaveBeenCalled();
  });

  it('looking up a review refuses a shabad id that is not a number', async () => {
    const res = await lookup(request('/api/feedback/x', { email: 'a@b.c' }), {
      params: Promise.resolve({ shabadId: '1528/../../admin' }),
    });
    expect(res.status).toBe(400);
    expect(sodh).not.toHaveBeenCalled();
  });

  it('looking up a review passes it through', async () => {
    const res = await lookup(request('/api/feedback/1528', { email: 'a@b.c' }), {
      params: Promise.resolve({ shabadId: '1528' }),
    });
    expect(res.status).toBe(200);
    expect(sodh.mock.calls[0][0]).toBe('https://sodh.example/api/sttm-shabad-feedback/1528');
  });

  it('a review that Sodh fails to save is not reported as saved', async () => {
    sodh.mockResolvedValue(new Response('{"status":"error"}', { status: 500 }));
    const res = await submit(request('/api/feedback', { shabadId: 1528, rating: { accuracy: 5 } }));
    expect(res.status).toBe(500);
  });
});
