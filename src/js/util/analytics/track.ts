// GA4 tracking wrapper. Every analytics call in the app funnels through here so
// events reach the GA4 property with structured, sanitized params. The legacy
// clickEvent/errorEvent/pageView helpers (events.ts, page-view.ts) are thin
// shims over trackEvent/trackPageView, so all existing call sites report to GA4
// without being edited — see ANALYTICS_PLAN.md.

const GA4_ID = process.env.GA_MEASUREMENT_ID || '';
const DEBUG = process.env.GA_DEBUG === 'true';

// GA4 caps string param values at 100 chars.
const MAX_VALUE_LENGTH = 100;

export type AnalyticsParams = Record<string, string | number | boolean | undefined>;

/**
 * Drop empty values, clamp long strings (also our first line of defence against
 * accidentally sending raw user text — real PII fixes happen at the call site).
 */
export function sanitize(params: AnalyticsParams): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (typeof value === 'string') {
      out[key] = value.length > MAX_VALUE_LENGTH ? value.slice(0, MAX_VALUE_LENGTH) : value;
    } else if (typeof value === 'number') {
      out[key] = Number.isFinite(value) ? value : 0;
    } else {
      out[key] = value; // boolean
    }
  }
  return out;
}

/**
 * Normalise a legacy action into a GA4 event name: snake_case, `[a-z0-9_]` only,
 * must start with a letter, max 40 chars. e.g. `search-query` -> `search_query`.
 */
export function normalizeName(action: string | number | undefined): string {
  const cleaned = String(action ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/^[^a-z]+/, '');
  return (cleaned || 'event').slice(0, 40);
}

// A comma segment shaped like `key:value` (word-ish key, then a colon).
const KV_SEGMENT = /^\s*[\w.-]+\s*:/;

/**
 * Explode a legacy packed label into structured params:
 *   "page:/x,item_id:5,is_logged_in:true" -> { page:'/x', item_id:'5', is_logged_in:'true' }
 * Anything that isn't a clean key:value list (plain values, error messages with
 * stray colons) is kept whole under `label`.
 */
export function parseLegacyLabel(label: string | number | undefined): AnalyticsParams {
  if (label === undefined || label === null || label === '') return {};
  if (typeof label === 'number') return { label };

  const text = String(label);
  const segments = text.split(',');
  if (segments.length > 0 && segments.every((segment) => KV_SEGMENT.test(segment))) {
    const out: AnalyticsParams = {};
    for (const segment of segments) {
      const colon = segment.indexOf(':');
      out[normalizeName(segment.slice(0, colon))] = segment.slice(colon + 1).trim();
    }
    return out;
  }
  return { label: text };
}

/** Send a GA4 event. No-op on the server or before gtag has loaded. */
export function trackEvent(name: string, params: AnalyticsParams = {}): void {
  const clean = sanitize(params);
  // eslint-disable-next-line no-console
  if (DEBUG) console.debug('[ga4]', name, clean);
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  // send_to scopes the event to the GA4 stream (not the Google Ads tag).
  window.gtag('event', name, GA4_ID ? { ...clean, send_to: GA4_ID } : clean);
}

/** Send a GA4 page_view for a client-side navigation. */
export function trackPageView(path: string): void {
  const params: AnalyticsParams = { page_path: path };
  if (typeof window !== 'undefined') params.page_location = window.location.href;
  trackEvent('page_view', params);
}

// --- Workflow / funnel envelope ---------------------------------------------
// A "flow" is a multi-step journey (search, controller, …). Every step carries
// `flow` + `flow_step` + a `flow_id` so GA4 can stitch and funnel one journey.
// A flow_id is minted at step 1 and reused by later steps (surviving client
// navigations via sessionStorage), so distinct journeys stay separable.

const flowIds: Record<string, string> = {};

function mintId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${Date.now().toString(36)}-${rand}`;
}

function flowId(flow: string, startsFlow: boolean): string {
  const key = `sttm_flow_${flow}`;
  if (startsFlow) {
    flowIds[flow] = mintId();
    try { sessionStorage.setItem(key, flowIds[flow]); } catch { /* storage unavailable */ }
    return flowIds[flow];
  }
  if (!flowIds[flow]) {
    try { flowIds[flow] = sessionStorage.getItem(key) || mintId(); } catch { flowIds[flow] = mintId(); }
  }
  return flowIds[flow];
}

/**
 * Track one step of a workflow. `step === 1` begins a new journey (mints a fresh
 * flow_id); later steps reuse it. e.g.
 *   trackFlowStep('search', 1, 'search_submitted', { search_type, source })
 */
export function trackFlowStep(
  flow: string,
  step: number,
  name: string,
  params: AnalyticsParams = {},
): void {
  trackEvent(name, { ...params, flow, flow_step: step, flow_id: flowId(flow, step === 1) });
}
