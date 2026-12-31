import { NextRequest } from 'next/server';

/**
 * Origins allowed to call the state-changing / paid API routes. Shared so the
 * list lives in one place (adding a deployment domain is a one-line change).
 * The `_lib` folder is a Next.js private folder, so it is excluded from routing.
 */
const allowedOrigins =
  // APP_ENV, not NODE_ENV: NODE_ENV is `production` for every `next build`
  // (dev deployment included) and is inlined at build time. APP_ENV is `dev`
  // in development and unset in production.
  process.env.APP_ENV === 'dev'
    ? [
        'http://localhost:8081',
        'http://localhost:3000',
        'https://www.sikhitothemax.org',
        'https://sikhitothemax.org',
        'https://next.sikhitothemax.org',
        'https://dev.sikhitothemax.org',
        'https://www.dev.sikhitothemax.org',
        'https://sttm-next.vercel.app',
      ]
    : [
        'https://www.sikhitothemax.org',
        'https://sikhitothemax.org',
        'https://next.sikhitothemax.org',
        'https://dev.sikhitothemax.org',
        'https://www.dev.sikhitothemax.org',
        'https://sttm-next.vercel.app',
      ];

/**
 * True only when the request's Origin/Referer is present **and** allowlisted.
 *
 * A missing header is rejected too: browsers always send Origin on a POST, so
 * in-app requests are unaffected, but this blocks direct server-side / curl
 * calls (a bare `origin && …` check is bypassable by omitting the header).
 *
 * The header is normalised to its scheme://host[:port] origin and matched
 * **exactly**. This avoids the `startsWith` bypass — e.g. an Origin of
 * `https://sikhitothemax.org.evil.com` would otherwise pass a
 * `startsWith('https://sikhitothemax.org')` check. Normalising via `URL` also
 * strips a Referer's path so the fallback still matches on origin alone.
 */
export function isAllowedOrigin(request: NextRequest): boolean {
  const header =
    request.headers.get('origin') || request.headers.get('referer');
  if (!header) {
    return false;
  }
  let origin: string;
  try {
    origin = new URL(header).origin;
  } catch {
    return false;
  }
  return allowedOrigins.includes(origin);
}
