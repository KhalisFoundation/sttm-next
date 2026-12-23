/* eslint-disable @typescript-eslint/no-var-requires -- CommonJS config file; require() is expected here */
/** @type {import('next').NextConfig} */

// Base URLs — every endpoint in `env` below is derived from these, so .env only
// needs the base (BANIDB_API / STTM_API / SODH_API), not one var per endpoint.
const BANIDB_API = (process.env.BANIDB_API || 'https://api.banidb.com/v2').replace(/\/+$/, '');
const STTM_API = (process.env.STTM_API || 'https://api.sikhitothemax.org').replace(/\/+$/, '');

const nextConfig = {
  // SCSS compiled by Next.js — resolve paths from project root (like the old sass CLI)
  sassOptions: {
    includePaths: [__dirname],
    silenceDeprecations: ['legacy-js-api', 'import', 'global-builtin', 'color-functions', 'slash-div', 'mixed-decls'],
  },
  // Disable strict mode initially for legacy compatibility
  reactStrictMode: false,

  // Lint runs in the PR checks (.github/workflows/pr-checks.yml), not in
  // `next build`: `next lint` is deprecated and there is no Next eslint config.
  // Type errors do fail the build.
  eslint: {
    ignoreDuringBuilds: true,
  },

  // BaniDB / STTM endpoints inlined into the client bundle (all browser-read,
  // public URLs), DERIVED from the base URLs above — one source of truth. Other
  // browser vars (SP_API, CHANGE_PASSWORD_URL, KHALIS_USER_STORE_API…) are added
  // from the schema's `inline: true` flag in module.exports below. Server-only
  // vars (KHALIS_AI_API/ORIGIN, SODH_API) and secrets are deliberately NOT here,
  // so they are never shipped to the browser.
  env: {
    API_URL: `${BANIDB_API}/`,
    BANIS_API_URL: `${BANIDB_API}/banis`,
    AMRIT_KEERTAN_API_URL: `${BANIDB_API}/amritkeertan`,
    AMRIT_KEERTAN_SHABADS_API_URL: `${BANIDB_API}/shabads`,
    RAAGS_API_URL: `${BANIDB_API}/raags`,
    WRITERS_API_URL: `${BANIDB_API}/writers/`,
    SYNC_API_URL: `${STTM_API}/`,
    CEREMONIES_URL: `${STTM_API}/ceremonies/`,
    DOODLE_URL: `${STTM_API}/doodle/`,
  },

  // Transpile legacy modules if needed
  transpilePackages: ['react-device-detect'],

  // Allow legacy imports from src/js
  webpack: (config, { isServer }) => {
    // Add alias for @ to point to src/js (matching existing babel config)
    config.resolve.alias['@'] = require('path').resolve(__dirname, 'src/js');

    // Replace anvaad-js with a shim on the server (its UMD bundle uses `self`)
    if (isServer) {
      config.resolve.alias['anvaad-js'] = require('path').resolve(__dirname, 'src/js/util/anvaad-shim.js');
    }

    return config;
  },

  // Disable image optimization for now (keep existing behavior)
  images: {
    unoptimized: true,
  },

  async redirects() {
    return [
      { source: '/random', destination: '/shabad?random', permanent: true },
      { source: '/search.asp', destination: '/', permanent: true },
      { source: '/rehat.asp', destination: 'https://khalisfoundation.org/portfolio/maryada/', permanent: true },
      { source: '/tabla.asp', destination: 'https://tabla.pro', permanent: true },
      // Deep-link alias: /khalis-ai lands on the home page with the Ask Khalis AI
      // tab focused (Home reads ?mode=khalis-ai — see pages/Home/index.tsx).
      { source: '/khalis-ai', destination: '/?mode=khalis-ai', permanent: false },
    ];
  },

  // Site-wide security response headers.
  //
  // NOTE: X-Frame-Options / CSP `frame-ancestors` are intentionally OMITTED.
  // The /embed.js feature frames the site cross-origin
  // (`<iframe src="https://sttm.co/?ang=…">`) from arbitrary third-party pages,
  // and it frames the root route — so a SAMEORIGIN / frame-ancestors policy
  // would break every third-party embed. Clickjacking hardening requires moving
  // the embed to a dedicated frameable route first, then framing can be locked
  // down everywhere else.
  //
  // Permissions-Policy leaves microphone at its default (self) because in-app
  // voice input needs it; camera/geolocation are unused and blocked.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
          { key: 'Permissions-Policy', value: 'camera=(), geolocation=()' },
        ],
      },
    ];
  },
};

// The Bani Controller page as plain files, for the desktop app to serve to
// phones on its Wi-Fi (scripts/build-desktop-pages.mjs sets this). Same
// components and styles as the site; only `*.desktop.tsx` route files count,
// so the build holds just that page (and /presenter, the controller's
// projector preview).
const desktopPages = (config) => {
  // Plain files have no server to send headers or redirects.
  const exportable = { ...config };
  delete exportable.headers;
  delete exportable.redirects;
  return {
    ...exportable,
    output: 'export',
    distDir: '.next-desktop',
    // Two entries on purpose: Next passes this list to its loader in a query
    // string, and a one-item list arrives as a plain string it misreads.
    pageExtensions: ['desktop.tsx', 'desktop.ts'],
    env: {
      ...exportable.env,
      // The desktop answers these itself, from its own database, at the
      // address the page came from: the phone needs no internet.
      API_URL: '/api/v2/',
      BANIS_API_URL: '/api/v2/banis',
      WRITERS_API_URL: '/api/v2/writers/',
      RAAGS_API_URL: '/api/v2/raags',
      CEREMONIES_URL: '/api/ceremonies/',
    },
  };
};

// Merge the schema's `inline: true` vars into the client env from a single
// source of truth — to expose a new var to the browser, set `inline: true` in
// env.schema.mts and nothing here changes. inlineEnv throws if anything marked
// `secret` is flagged inline, so a secret can never reach the client bundle.
module.exports = async () => {
  const { schema } = await import('./src/config/env.schema.mts');
  const { inlineEnv } = await import('./src/config/env-kit.mts');
  const config = {
    ...nextConfig,
    env: {
      ...nextConfig.env,
      ...inlineEnv(schema, process.env),
      PRODUCTION: process.env.NODE_ENV === 'production' ? 'true' : 'false',
    },
  };
  return process.env.STTM_DESKTOP_PAGES ? desktopPages(config) : config;
};
