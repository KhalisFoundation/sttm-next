/**
 * @jest-environment node
 */
// The Khalis AI proxy: what it lets through to the backend, and what the daily
// token budget gates.
import { NextRequest } from 'next/server';

const mockPeek = jest.fn();
jest.mock('@/util/khalis-ai-quota', () => ({
  QUOTA_ENABLED: true,
  resolveIdentity: () => ({ kind: 'device', id: 'device-1' }),
  peekTokenQuota: (...args: unknown[]) => mockPeek(...args),
  consumeTokenQuota: jest.fn(),
  setQuotaHeaders: jest.fn(),
  deviceCookie: () => 'kai_device=1',
  rateLimitedResponse: () => new Response('{"error":"rate_limited"}', { status: 429 }),
  quotaUnavailableResponse: () => new Response('{"error":"quota_unavailable"}', { status: 503 }),
}));

import { GET, POST } from '../[...path]/route';

// An allowlisted origin in every environment.
const SITE = 'https://www.sikhitothemax.org';
const OVER_LIMIT = { status: 'ok', quota: { allowed: false, limit: 10, remaining: 0, resetsAt: '' } };
const UNDER_LIMIT = { status: 'ok', quota: { allowed: true, limit: 10, remaining: 5, resetsAt: '' } };

const call = (handler: typeof POST, path: string[], init: { method?: string; origin?: string | null } = {}) => {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (init.origin !== null) headers.set('origin', init.origin ?? SITE);
  const request = new NextRequest(`${SITE}/api/khalis-ai/${path.join('/')}`, {
    method: init.method ?? 'POST',
    headers,
    body: (init.method ?? 'POST') === 'GET' ? undefined : '{}',
  });
  return handler(request, { params: Promise.resolve({ path }) });
};

describe('Khalis AI proxy', () => {
  let backend: jest.Mock;

  beforeEach(() => {
    mockPeek.mockReset().mockResolvedValue(UNDER_LIMIT);
    backend = jest.fn().mockResolvedValue(new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }));
    (global as unknown as { fetch: unknown }).fetch = backend;
  });

  it('blocks a regeneration once the daily limit is reached, like a new turn', async () => {
    mockPeek.mockResolvedValue(OVER_LIMIT);
    const res = await call(POST, ['chat', 'turn', 'turn-1', 'regenerate']);
    expect(res.status).toBe(429);
    expect(backend).not.toHaveBeenCalled();
  });

  it('checks the limit before a new turn', async () => {
    mockPeek.mockResolvedValue(OVER_LIMIT);
    const res = await call(POST, ['chat', 'turn']);
    expect(res.status).toBe(429);
    expect(backend).not.toHaveBeenCalled();
  });

  it('forwards a regeneration under the limit', async () => {
    const res = await call(POST, ['chat', 'turn', 'turn-1', 'regenerate']);
    expect(res.status).toBe(200);
    expect(mockPeek).toHaveBeenCalled();
    expect(backend.mock.calls[0][0]).toMatch(/\/api\/khalis-ai\/v1\/chat\/turn\/turn-1\/regenerate$/);
  });

  it("refuses a POST from another site's page", async () => {
    const res = await call(POST, ['explain'], { origin: 'https://evil.example' });
    expect(res.status).toBe(403);
    expect(backend).not.toHaveBeenCalled();
  });

  it('refuses a POST with no Origin', async () => {
    const res = await call(POST, ['find'], { origin: null });
    expect(res.status).toBe(403);
    expect(backend).not.toHaveBeenCalled();
  });

  it('still serves reads without an Origin', async () => {
    const res = await call(GET, ['chat', 'session'], { method: 'GET', origin: null });
    expect(res.status).toBe(200);
    expect(backend).toHaveBeenCalled();
  });

  it('refuses path segments that would climb out of the API', async () => {
    const res = await call(POST, ['..', '..', 'admin']);
    expect(res.status).toBe(400);
    expect(backend).not.toHaveBeenCalled();
  });

  it('encodes each path segment', async () => {
    await call(POST, ['chat', 'turn', 'a b', 'regenerate']);
    expect(backend.mock.calls[0][0]).toMatch(/\/chat\/turn\/a%20b\/regenerate$/);
  });
});
