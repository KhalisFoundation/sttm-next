import { NextRequest } from 'next/server';

import { isAllowedOrigin } from '../../_lib/allowed-origins';
import {
  QUOTA_ENABLED,
  resolveIdentity,
  peekTokenQuota,
  consumeTokenQuota,
  setQuotaHeaders,
  deviceCookie,
  rateLimitedResponse,
  quotaUnavailableResponse,
  type Identity,
  type QuotaResult,
} from '@/util/khalis-ai-quota';

// Same-origin proxy to the (new) Khalis AI chat backend.
//
// The backend uses sameSite:strict cookies + a strict `Origin === WEB_ORIGIN`
// check and ships no CORS headers, so the browser can't call it cross-origin.
// This route is also the token-budget enforcement point for the new AI:
// `POST chat/turn` and `POST chat/turn/<id>/regenerate` are gated against the
// daily token budget in khalis-user-store
// (`/quota/tokens`). It peeks before forwarding (same fail-closed-on-4xx /
// fail-open-on-5xx semantics as the question quota), then deducts the turn's
// whole-pipeline `chargeableTokens` — reported on the answer_complete terminal
// event — once the stream ends. Non-answers and cache hits are free.
// See DAILY-QUESTION-LIMITS.md.

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const BACKEND = process.env.KHALIS_AI_API || 'http://127.0.0.1:5173';
const BACKEND_ORIGIN = process.env.KHALIS_AI_ORIGIN || 'http://127.0.0.1:5173';

const FORWARD_REQUEST_HEADERS = [
  'cookie',
  'content-type',
  'accept',
  'x-csrf-token',
  'idempotency-key',
  'last-event-id',
];

// Turns run the whole answer pipeline: asking one, and regenerating one
// grounded in another shabad. Both are gated by the daily token budget.
const TURN_PATH = /^chat\/turn(\/[^/]+\/regenerate)?$/;

const jsonError = (status: number, error: string) =>
  new Response(JSON.stringify({ error }), {
    status,
    headers: { 'content-type': 'application/json' },
  });

async function proxy(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  // Only plain path segments: never `.`/`..` or anything that could climb out
  // of /api/khalis-ai/v1/ on the backend.
  if (path.some((segment) => !segment || segment === '.' || segment === '..' || /[/\\]/.test(segment))) {
    return jsonError(400, 'bad_path');
  }
  // Calls that run models or change data come only from the site itself. The
  // proxy sets the backend's Origin itself, so the backend's own Origin check
  // can't do this. (Like the other paid routes: this stops other sites'
  // pages, not scripts that fake the header.)
  if (request.method !== 'GET' && !isAllowedOrigin(request)) {
    return jsonError(403, 'origin_not_allowed');
  }
  const pathStr = path.join('/');
  const target = `${BACKEND}/api/khalis-ai/v1/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`;

  // Read-only quota for the UI's "N left today" hint — handled here, not forwarded.
  if (QUOTA_ENABLED && request.method === 'GET' && pathStr === 'quota') {
    const identity = resolveIdentity(request);
    const outcome = await peekTokenQuota(identity);
    const quota = outcome.status === 'ok' ? outcome.quota : null;
    const headers = new Headers({
      'content-type': 'application/json',
      'cache-control': 'no-store',
    });
    if (quota) setQuotaHeaders(headers, quota);
    if (identity.newDeviceId) headers.append('set-cookie', deviceCookie(identity.newDeviceId));
    const body = quota
      ? { limit: quota.limit, remaining: quota.remaining, resetsAt: quota.resetsAt }
      : {};
    return new Response(JSON.stringify(body), { status: 200, headers });
  }

  // Daily limit: peek before forwarding, then consume synchronously once the
  // backend has served the turn (below). Resolving the identity once (shared by
  // peek, consume and the device cookie) keeps an anonymous first turn from
  // minting a different random device for peek vs consume.
  const isTurn = request.method === 'POST' && TURN_PATH.test(pathStr);
  const identity = QUOTA_ENABLED && isTurn ? resolveIdentity(request) : null;
  let quotaSnapshot: QuotaResult | null = null;

  if (identity) {
    const outcome = await peekTokenQuota(identity);
    // Fail CLOSED on a 4xx (wrong secret / wrong URL): a persistent misconfig
    // that never self-heals and is exactly the "silently unlimited" path, so
    // block the turn — it surfaces loudly as "the AI stopped working" and gets
    // fixed. Fail OPEN on a transient outage (5xx / network / timeout) so a
    // brief store blip doesn't take the whole feature down (already logged in
    // the quota util). KHALIS_AI_QUOTA_ENABLED=false skips all of this.
    if (outcome.status === 'denied') {
      return quotaUnavailableResponse(identity.newDeviceId);
    }
    if (outcome.status === 'ok') {
      quotaSnapshot = outcome.quota;
      if (!quotaSnapshot.allowed) return rateLimitedResponse(quotaSnapshot, identity.newDeviceId);
    }
    // outcome.status === 'unavailable' → proceed without a quota snapshot.
  }

  const headers = new Headers();
  for (const name of FORWARD_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set('origin', BACKEND_ORIGIN);

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.text() : undefined,
      redirect: 'manual',
    });
  } catch {
    return new Response(JSON.stringify({ error: 'khalis_ai_unreachable' }), {
      status: 502,
      headers: { 'content-type': 'application/json' },
    });
  }

  const responseHeaders = new Headers();
  const contentType = upstream.headers.get('content-type');
  if (contentType) responseHeaders.set('content-type', contentType);
  const cacheControl = upstream.headers.get('cache-control');
  if (cacheControl) responseHeaders.set('cache-control', cacheControl);
  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append('set-cookie', cookie);
  }
  // Headers carry the pre-turn peek snapshot (the deduction hasn't happened yet —
  // see below). The composer re-peeks GET quota when the turn settles, so the
  // "N left today" hint catches up to the post-deduction balance.
  if (quotaSnapshot) setQuotaHeaders(responseHeaders, quotaSnapshot);
  if (identity?.newDeviceId) responseHeaders.append('set-cookie', deviceCookie(identity.newDeviceId));

  // Unlike the question count (a flat one-per-turn charged synchronously), a
  // token charge is the turn's whole-pipeline chargeableTokens, which the
  // backend reports only on the terminal event. So the deduction rides the SSE
  // stream: tee it through unchanged and, once the terminal arrives, deduct —
  // but only for a grounded answer that wasn't a cache hit (non-answers and
  // cache hits are free, per Token.MD). A client that disconnects before the
  // terminal is not charged (a known edge to revisit).
  if (identity && upstream.ok && upstream.body) {
    return new Response(consumeTokensOnAnswer(upstream.body, identity), {
      status: upstream.status,
      headers: responseHeaders,
    });
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

// Pass the turn's SSE stream through unchanged while capturing it, then deduct
// the turn's chargeable tokens once the terminal event is known. Runs on stream
// end so a provider timeout / refusal / no-match never charges, and a cache hit
// (cacheStatus "hit") is free.
function consumeTokensOnAnswer(
  upstreamBody: ReadableStream<Uint8Array>,
  identity: Identity,
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  let sse = '';
  const transform = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      sse += decoder.decode(chunk, { stream: true });
    },
    async flush() {
      sse += decoder.decode();
      const terminal = terminalInfo(sse);
      if (terminal.outcome !== 'answer_complete') return;
      const amount =
        terminal.cacheStatus === 'hit' ? 0 : (terminal.chargeableTokens ?? 0);
      if (amount > 0) await consumeTokenQuota(identity, amount);
    },
  });
  return upstreamBody.pipeThrough(transform);
}

interface TerminalInfo {
  // answer_complete | source_only | no_match | refusal | error, or null if no
  // terminal event arrived (e.g. the client aborted mid-stream — not charged).
  outcome: string | null;
  cacheStatus?: string;
  // Whole-turn chargeable tokens the backend reports on an answer_complete turn.
  chargeableTokens?: number;
}

function terminalInfo(sse: string): TerminalInfo {
  for (const frame of sse.split(/\r?\n\r?\n/)) {
    if (!/^event:[ \t]*terminal[ \t]*$/m.test(frame)) continue;
    const data = frame
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice('data:'.length).trim())
      .join('');
    try {
      const envelope = JSON.parse(data) as {
        data?: {
          outcome?: string;
          cacheStatus?: string;
          usage?: { chargeableTokens?: number };
        };
      };
      return {
        outcome: envelope.data?.outcome ?? null,
        cacheStatus: envelope.data?.cacheStatus,
        chargeableTokens: envelope.data?.usage?.chargeableTokens,
      };
    } catch {
      return { outcome: null };
    }
  }
  return { outcome: null };
}

export const GET = proxy;
export const POST = proxy;
export const DELETE = proxy;
