import createClient, { Middleware } from 'openapi-fetch';
import { freshAccessToken, recoverAccessToken } from '@/util/sso';
import type { paths } from './types.gen';

const BEARER = 'Bearer ';

// A copy of each signed-in request, body included, in case it has to be sent
// again with a new token.
const copies = new WeakMap<Request, Request>();

// Inject Authorization on every request when a token is present. Endpoints
// whose `security` block is empty (like /health) simply ignore the header.
// A request the server refuses (401) is sent once more with a refreshed token.
const authMiddleware: Middleware = {
  async onRequest({ request }) {
    if (typeof window === 'undefined') return request;
    const token = await freshAccessToken();
    if (!token) return request;
    request.headers.set('Authorization', `${BEARER}${token}`);
    copies.set(request, request.clone());
    return request;
  },
  async onResponse({ request, response }) {
    const copy = copies.get(request);
    const sent = request.headers.get('Authorization');
    if (response.status !== 401 || !copy || !sent?.startsWith(BEARER)) return response;
    const recovery = await recoverAccessToken(sent.slice(BEARER.length));
    if (recovery.status !== 'token') return response;
    copy.headers.set('Authorization', `${BEARER}${recovery.accessToken}`);
    return fetch(copy);
  },
};

// Single shared instance. Base URL comes from the build-time env, with a
// localhost fallback so dev works without an extra setup step.
export const khalisUserStore = createClient<paths>({
  // Strip any trailing slash so paths like `/folders/...` don't produce a `//`
  // (which 308-redirects on Vercel and breaks preflighted, authed requests).
  baseUrl: (process.env.KHALIS_USER_STORE_API || 'http://localhost:3500').replace(/\/+$/, ''),
});

khalisUserStore.use(authMiddleware);
