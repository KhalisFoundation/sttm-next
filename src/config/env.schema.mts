// Single source of truth for sttm-next's environment variables.
//
// Used two ways, from this one definition (no drift):
//   • `npm run env:check`   — validates the current env, listing every problem
//     (also runs automatically before dev / build / start via the pre* scripts).
//   • `npm run env:example` — regenerates .env.example with these comments.
//
// See env-kit.ts for the spec fields. Rule of thumb:
//   default            → safe public value, optional everywhere
//   devDefault         → local default in dev, REQUIRED in production (hard fail)
//   insecureDevDefault → local default in dev, WARNS (not fatal) in production

import type { EnvSchema } from './env-kit.mts';

export const schema: EnvSchema = {
  // --- Base API URLs (individual endpoints are derived from these in next.config.js) ---
  BANIDB_API: { type: 'url', default: 'https://api.banidb.com/v2', desc: 'BaniDB v2 base URL (banis, writers, raags, amritkeertan… derive from this).' },
  STTM_API: { type: 'url', default: 'https://api.sikhitothemax.org', desc: 'SikhiToTheMax base URL (sync, ceremonies, doodle derive from this).' },
  SODH_API: { type: 'url', default: 'https://sodh-api.banidb.com', desc: 'Sodh API (AI translations + shabad review/feedback).' },
  APP_ENV: { type: 'string', default: '', desc: '`dev` in development, unset in production. Sent to Sodh as `node_env` (AI translations) and enables the localhost API origins. Set to `dev` by the dev deploy workflow.' },
  SP_API: { type: 'url', default: 'https://serviceprovider.khalis.net', inline: true, desc: 'Khalis SSO / service provider base URL (read in the browser).' },
  CHANGE_PASSWORD_URL: { type: 'url', default: 'https://sso.khalis.net/profile/?redirect_url=https://www.sikhitothemax.org', inline: true, desc: 'Where the "Change password" button in account settings points (read in the browser). Include `redirect_url` so the SSO page can send the reader back to this site.' },

  // --- Analytics (optional) ---
  NEXT_PUBLIC_GA_ID: {
    type: 'string',
    default: '',
    desc: 'GA4 measurement id (empty = GA4 not loaded).',
    example: 'G-XXXXXXXXXX',
  },

  // --- Khalis AI backend routing (prod-required, local defaults in dev) ---
  KHALIS_AI_API: {
    type: 'url',
    desc: 'Khalis AI (streaming) backend base URL. Required — the AI feature needs it.',
  },
  KHALIS_AI_ORIGIN: {
    type: 'url',
    desc: 'Origin header sent to the AI backend (must equal its WEB_ORIGIN). Required.',
  },

  NEXT_PUBLIC_TERM_ANNOTATIONS: {
    type: 'bool',
    default: false,
    desc: 'Set true to underline and explain phrases in Prof Sahib Singh\'s English on the shabad page (Khalis AI /annotate).',
  },

  // --- Daily question quota (khalis-user-store) ---
  KHALIS_USER_STORE_API: {
    type: 'url',
    inline: true,
    desc: 'khalis-user-store quota API base URL (read in the browser). Required — quota enforcement needs it.',
  },
  QUOTA_INTERNAL_SECRET: {
    type: 'string',
    secret: true,
    desc: 'Shared secret for anonymous quota; must match khalis-user-store. Required.',
    example: 'openssl rand -hex 32',
  },
  QUOTA_IP_HASH_SECRET: {
    type: 'string',
    secret: true,
    insecureDevDefault: 'khalis-ai-quota-dev-secret',
    desc: 'HMAC secret for hashing anonymous IPs.',
    example: 'openssl rand -hex 32',
  },
  KHALIS_AI_QUOTA_ENABLED: {
    type: 'bool',
    default: true,
    desc: 'Set false to disable the daily quota (fail-open, on purpose).',
  },

  // --- Audio features (optional) ---
  AUDIO_API_PASS: { type: 'string', secret: true, default: '', desc: 'Password for the audio API (audio playback features).' },
  AUDIO_TRANSCRIPTION_KEY: { type: 'string', secret: true, default: '', desc: 'Key for the audio transcription service.' },
  AUDIO_TRANSCRIPTION_URL: { type: 'url', default: '', desc: 'Audio transcription service URL (when enabled).' },
};
