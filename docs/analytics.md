# Analytics (GA4) — event taxonomy & setup

Living reference for SikhiToTheMax's GA4 analytics. Keep this in sync with the
code whenever events change.

## How it works

- All events go through **GA4 via gtag**. The loader lives in `app/layout.tsx`
  (env-driven, `send_page_view: false`); the Google Ads tag is loaded alongside.
- Everything funnels through `src/js/util/analytics/track.ts`:
  - `trackEvent(name, params)` — send a GA4 event (sanitizes params: drops
    empties, clamps strings to 100 chars, scopes to the GA4 stream via `send_to`).
  - `trackPageView(path)` — a `page_view`; fired automatically on every SPA
    navigation by `RouteAnalytics` (mounted in the layout).
  - `trackFlowStep(flow, step, name, params)` — a workflow step; attaches
    `flow`, `flow_step`, and a `flow_id` (minted at step 1, reused across the
    journey via sessionStorage).
- Legacy helpers `clickEvent` / `errorEvent` / `pageView` are **back-compat
  shims** over the wrapper: they snake_case the action into a GA4 event name and
  explode packed `key:value,key:value` labels into structured params. So every
  existing call site already reports to GA4 with structured params.

## Configuration

Environment variables (see `.env.default`, wired in `next.config.js`):

| Var | Purpose |
|-----|---------|
| `GA_MEASUREMENT_ID` | GA4 id (`G-XXXXXXXX`). Empty locally so dev traffic isn't recorded. |
| `GA_ADS_ID` | Google Ads tag (defaults to the existing `AW-958770124`). |
| `GA_DEBUG` | `true` logs every event to the console (pair with a throwaway GA4 id + DebugView to test locally). |

## Naming standard

- Event names: `snake_case`, `<area>_<action>` (e.g. `search_submitted`).
- No raw user text ever (queries, transcripts, codes, emails). Send derived
  values instead (`query_length`, `transcript.length`, `reason`). The wrapper
  also clamps strings to 100 chars as a backstop.

## Reserved params → register these as GA4 custom dimensions

In GA4: **Admin → Custom definitions → Create custom dimension** (event-scoped),
one per param below, so they become filterable/segmentable in reports.

| Param | Meaning |
|-------|---------|
| `flow` | Workflow name (`search`, `ask`, `controller`, `sync`). |
| `flow_step` | Step number within the flow. |
| `flow_id` | Id stitching one journey's steps together. |
| `search_type` | Search type id. |
| `source` | Scripture source id. |
| `writer`, `raag` | Filter ids. |
| `result_count` | Number of results returned. |
| `position` | 1-based rank of a clicked result. |
| `query_length` | Length of a query (never the query itself). |
| `shabad_id`, `bani_id` | Content ids. |
| `entry` | Sub-entry point (e.g. `side_panel`). |
| `reason` | Failure reason (`code` / `pin` / `network` / `no_results` …). |
| `is_logged_in` | Auth state on the event. |
| `event_category` | `error` for error events (set by the shim). |

## Workflows (funnels)

Build each as a **GA4 Explore → Funnel exploration**, ordered by the steps below.
Filter to one flow via the `flow` dimension; use `flow_id` to inspect single
journeys.

### Search — `flow: search`
1. `search_submitted` — `search_type, source, writer, raag, query_length`
2. `search_results_shown` (`result_count`) **or** `no_results_found`
3. `search_result_clicked` — `position, shabad_id, search_type` (`entry: side_panel` from the side panel)

### Ask Khalis AI — `flow: ask`
1. `ask_submitted` — `query_length, source, writer, raag`
2. `ask_results_shown` (`result_count`) / `ask_no_results` / `ask_request_failed` (`reason`)
3. `ask_result_clicked` — `shabad_id, entry`

### Web Controller — `flow: controller`
1. `controller_code_submitted`
2. `controller_connect_attempt`
3. `controller_connected` **or** `controller_connect_failed` (`reason`)
4. `controller_disconnected`

Operator actions (post-connect engagement) are separate events, e.g.
`controller_verse_nav`, `controller_shortcut_clicked`, `controller_custom_shabad_added`.

### Sangat Sync — `flow: sync`
1. `sync_connect_attempt`
2. `sync_connected` **or** `sync_connect_failed` (`reason`)

Plus lifecycle events `sync_reconnect_clicked`, `sync_exited`, `sync_fullscreen_toggled`.

## Suggested conversions (GA4 → Admin → Events → Mark as conversion)

- `search_result_clicked` — search led to a shabad.
- `ask_result_clicked` — AI search led to a shabad.
- `controller_connected`, `sync_connected` — a session was established.
- `favourite_added` — engagement.

## Coverage beyond the funnels

Every other instrumented action (favourites, pothi, shortcuts, sundar-gutka
folders, settings, audio, auto-scroll, sidebar/header nav, autocomplete, …)
already reports to GA4 through the shims with structured params. Promote any of
them to `trackFlowStep` when you want to model it as its own funnel.

## Adding a new event

1. Prefer `trackEvent('area_action', { …params })` (or `trackFlowStep` for a
   workflow step) over the legacy `clickEvent`.
2. snake_case name; send only derived values (no raw user text).
3. If a param should be reportable, add it here and register the custom
   dimension in GA4.
