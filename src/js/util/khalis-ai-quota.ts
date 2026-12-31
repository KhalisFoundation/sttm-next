// Server-side helper (used by the AI proxy routes) that enforces the daily
// question quota via the khalis-user-store `/quota` endpoints. The count is
// stored in that service's DB and is SHARED across both AI backends (new and
// legacy) — one question is one question regardless of which AI served it.
//
// Identity: a logged-in caller forwards their Bearer token (the user-store keys
// on the stable user id). An anonymous caller is keyed on an httpOnly device
// cookie + hashed IP, sent with the shared internal secret so only this proxy
// can spend anonymous quota. See DAILY-QUESTION-LIMITS.md.

import { createHmac, randomUUID } from 'crypto';
import type { NextRequest } from 'next/server';

const USER_STORE = (
  process.env.KHALIS_USER_STORE_API || 'http://localhost:3500'
).replace(/\/+$/, '');
const INTERNAL_SECRET = process.env.QUOTA_INTERNAL_SECRET || '';
const IP_HASH_SECRET =
  process.env.QUOTA_IP_HASH_SECRET || 'khalis-ai-quota-dev-secret';

export const QUOTA_ENABLED = process.env.KHALIS_AI_QUOTA_ENABLED !== 'false';

const DEVICE_COOKIE = 'kai_device';
const DEVICE_COOKIE_MAX_AGE = 365 * 24 * 60 * 60; // 1 year

export interface QuotaResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetsAt: number; // epoch ms
}

export function deviceCookie(id: string): string {
  return `${DEVICE_COOKIE}=${id}; Path=/; Max-Age=${DEVICE_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax`;
}

function clientIp(request: NextRequest): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return request.headers.get('x-real-ip')?.trim() || '0.0.0.0';
}

function hashIp(ip: string): string {
  return createHmac('sha256', IP_HASH_SECRET)
    .update(ip)
    .digest('base64url')
    .slice(0, 24);
}

export interface Identity {
  authHeader: string | null;
  deviceId: string;
  ipHash: string;
  newDeviceId: string | null;
}

// Resolve the caller's quota identity ONCE per request. The route reuses the
// same Identity for the peek, the consume, and the device cookie — so an
// anonymous first turn (which has no device cookie yet) doesn't mint a different
// random device id for the peek vs the consume, which would leave the cookie's
// device permanently uncounted.
export function resolveIdentity(request: NextRequest): Identity {
  const authHeader = request.headers.get('authorization');
  let deviceId = request.cookies.get(DEVICE_COOKIE)?.value;
  let newDeviceId: string | null = null;
  if (!deviceId) {
    deviceId = randomUUID();
    newDeviceId = deviceId;
  }
  return {
    authHeader,
    deviceId,
    ipHash: hashIp(clientIp(request)),
    newDeviceId,
  };
}

function toResult(data: unknown): QuotaResult | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as {
    allowed?: boolean;
    limit?: number;
    remaining?: number;
    resetsAt?: string;
  };
  if (typeof d.allowed !== 'boolean') return null;
  return {
    allowed: d.allowed,
    limit: Number(d.limit ?? 0),
    remaining: Number(d.remaining ?? 0),
    resetsAt: d.resetsAt ? new Date(d.resetsAt).getTime() : Date.now(),
  };
}

// Outcome of a quota store call. Callers distinguish a persistent
// misconfiguration (4xx — wrong secret or wrong URL, never self-heals → fail
// CLOSED) from a transient outage (5xx / network / timeout → fail OPEN briefly,
// so a store blip doesn't take the whole AI feature down).
export type QuotaOutcome =
  | { status: 'ok'; quota: QuotaResult }
  | { status: 'denied'; code: number }
  | { status: 'unavailable'; reason: string };

async function callUserStore(
  identity: Identity,
  action: 'peek' | 'consume',
  options: { tokens?: boolean; amount?: number } = {},
): Promise<QuotaOutcome> {
  const { tokens = false, amount = 0 } = options;
  const base = tokens ? '/quota/tokens' : '/quota';
  const { authHeader, deviceId, ipHash } = identity;
  // Always send the anonymous identity too, not just the token: the store counts
  // a valid token as the user, and falls back to the device when the token is
  // expired or invalid. Without it, a stale token left in the browser after the
  // session ended got a 403 here, which fails closed and blocked every question.
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-internal-secret': INTERNAL_SECRET,
  };
  if (authHeader) headers.authorization = authHeader;

  let res: Response;
  try {
    if (action === 'peek') {
      const qs = `?deviceId=${encodeURIComponent(deviceId)}&ipHash=${encodeURIComponent(ipHash)}`;
      res = await fetch(`${USER_STORE}${base}${qs}`, { headers });
    } else {
      // A token consume carries the turn's chargeable-token `amount`; a question
      // consume carries nothing but the anonymous identity.
      const anonFields = { deviceId, ipHash };
      const body = tokens ? { amount, ...anonFields } : anonFields;
      res = await fetch(`${USER_STORE}${base}/consume`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
    }
  } catch (err) {
    // Network / DNS / timeout — the store is unreachable. Transient → fail OPEN.
    // eslint-disable-next-line no-console
    console.warn(
      `[khalis-ai] quota ${action} store unreachable at ${USER_STORE} — allowing the turn (fail open): ` +
        (err instanceof Error ? err.message : String(err)),
    );
    return { status: 'unavailable', reason: 'unreachable' };
  }

  if (!res.ok) {
    // 4xx = we're calling the store wrong (wrong internal secret, or wrong
    // URL/path). It never self-heals and is exactly the "silently unlimited"
    // path → fail CLOSED. 5xx = the store itself is erroring → transient →
    // fail OPEN.
    if (res.status >= 400 && res.status < 500) {
      // eslint-disable-next-line no-console
      console.error(
        `[khalis-ai] quota ${action} store responded ${res.status} — blocking the turn (fail closed). ` +
          (res.status === 401 || res.status === 403
            ? 'Check QUOTA_INTERNAL_SECRET matches the store.'
            : 'Check KHALIS_USER_STORE_API.'),
      );
      return { status: 'denied', code: res.status };
    }
    // eslint-disable-next-line no-console
    console.warn(
      `[khalis-ai] quota ${action} store responded ${res.status} — allowing the turn (fail open).`,
    );
    return { status: 'unavailable', reason: `http_${res.status}` };
  }

  const quota = toResult(await res.json().catch(() => null));
  if (!quota) {
    // Unrecognized body — ambiguous, so treat it as a transient store problem
    // (fail open) rather than blocking everyone on a response-shape change.
    // eslint-disable-next-line no-console
    console.warn(
      `[khalis-ai] quota ${action} store returned an unrecognized body — allowing the turn (fail open).`,
    );
    return { status: 'unavailable', reason: 'bad_body' };
  }
  return { status: 'ok', quota };
}

/** Read the caller's remaining quota without consuming. */
export function peekQuota(identity: Identity): Promise<QuotaOutcome> {
  return callUserStore(identity, 'peek');
}

/** Consume one question (call once a turn has actually been served). */
export function consumeQuota(identity: Identity): Promise<QuotaOutcome> {
  return callUserStore(identity, 'consume');
}

/** Read the caller's remaining daily token budget without deducting. Same
 *  fail-closed (4xx) / fail-open (5xx / unreachable) semantics as peekQuota. */
export function peekTokenQuota(identity: Identity): Promise<QuotaOutcome> {
  return callUserStore(identity, 'peek', { tokens: true });
}

/** Deduct a served turn's chargeable tokens from the caller's token budget.
 *  Called once the turn's terminal event has reported the amount. */
export function consumeTokenQuota(
  identity: Identity,
  amount: number,
): Promise<QuotaOutcome> {
  return callUserStore(identity, 'consume', { tokens: true, amount });
}

export function setQuotaHeaders(headers: Headers, quota: QuotaResult): void {
  headers.set('x-quota-limit', String(quota.limit));
  headers.set('x-quota-remaining', String(quota.remaining));
  headers.set('x-quota-reset', String(Math.floor(quota.resetsAt / 1000)));
}

// The 429 both AI proxies return when the daily limit is hit. `x-quota-exceeded`
// distinguishes it from a backend's own burst-limit 429.
export function rateLimitedResponse(
  quota: QuotaResult,
  newDeviceId: string | null,
): Response {
  const retryAfter = Math.max(1, Math.ceil((quota.resetsAt - Date.now()) / 1000));
  const headers = new Headers({
    'content-type': 'application/json',
    'retry-after': String(retryAfter),
    'cache-control': 'no-store',
    'x-quota-exceeded': 'daily',
  });
  setQuotaHeaders(headers, quota);
  if (newDeviceId) headers.append('set-cookie', deviceCookie(newDeviceId));
  return new Response(
    JSON.stringify({
      error: 'daily_question_limit',
      limit: quota.limit,
      resetsAt: quota.resetsAt,
    }),
    { status: 429, headers },
  );
}

// Returned when the quota can't be confirmed (store misconfigured/unreachable)
// and the proxy fails closed rather than serve an uncounted turn. 503 so it
// reads as a service problem (not the user's fault or a real rate limit), with
// a short retry-after; `x-quota-unavailable` lets the UI show an outage message
// distinct from the daily-limit 429.
export function quotaUnavailableResponse(newDeviceId: string | null): Response {
  const headers = new Headers({
    'content-type': 'application/json',
    'cache-control': 'no-store',
    'retry-after': '30',
    'x-quota-unavailable': '1',
  });
  if (newDeviceId) headers.append('set-cookie', deviceCookie(newDeviceId));
  return new Response(JSON.stringify({ error: 'quota_unavailable' }), {
    status: 503,
    headers,
  });
}
