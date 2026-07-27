/** @type {import('next').NextConfig} */
const nextConfig = {
  // SCSS compiled by Next.js — resolve paths from project root (like the old sass CLI)
  sassOptions: {
    includePaths: [__dirname],
    silenceDeprecations: ['legacy-js-api', 'import', 'global-builtin', 'color-functions', 'slash-div', 'mixed-decls'],
  },
  // Disable strict mode initially for legacy compatibility
  reactStrictMode: false,

  // Skip ESLint during builds — legacy codebase has pre-existing violations
  eslint: {
    ignoreDuringBuilds: true,
  },

  // Skip TypeScript errors during builds — legacy codebase has pre-existing violations
  typescript: {
    ignoreBuildErrors: true,
  },

  // Environment variables (matching existing webpack DefinePlugin)
  env: {
    API_URL: process.env.API_URL || 'https://api.banidb.com/v2/',
    SYNC_API_URL: process.env.SYNC_API_URL || 'https://api.sikhitothemax.org/',
    BANIS_API_URL: process.env.BANIS_API_URL || 'https://api.banidb.com/v2/banis',
    CEREMONIES_URL: process.env.CEREMONIES_URL || 'https://api.sikhitothemax.org/ceremonies/',
    AMRIT_KEERTAN_API_URL: process.env.AMRIT_KEERTAN_API_URL || 'https://api.banidb.com/v2/amritkeertan',
    AMRIT_KEERTAN_SHABADS_API_URL: process.env.AMRIT_KEERTAN_SHABADS_API_URL || 'https://api.banidb.com/v2/shabads',
    GURBANIBOT_URL: process.env.GURBANIBOT_URL || 'https://gurbanichatbot.sikhitothemax.org/',
    WRITERS_API_URL: process.env.WRITERS_API_URL || 'https://api.banidb.com/v2/writers/',
    BANNERS_URL: process.env.BANNERS_URL || 'https://api.sikhitothemax.org/messages/web',
    DOODLE_URL: process.env.DOODLE_URL || 'https://api.sikhitothemax.org/doodle/',
    SP_API: process.env.SP_API || 'https://serviceprovider.khalis.net',
    CHANGE_PASSWORD_URL: process.env.CHANGE_PASSWORD_URL || 'https://sso.khalis.net/lostpassword/',
    KHALIS_USER_STORE_API: process.env.KHALIS_USER_STORE_API || 'http://localhost:3500',
    SHABAD_REVIEW_API: process.env.SHABAD_REVIEW_API || 'https://sodh-api.banidb.com',
    SODH_API: process.env.SODH_API || 'https://sodh-api.banidb.com',
    PRODUCTION: process.env.NODE_ENV === 'production' ? 'true' : 'false',
    // Google Analytics (GA4) + Google Ads. GA4 id is empty by default so local
    // dev doesn't pollute the property; set it per-environment. GA_DEBUG=true
    // logs every event to the console instead of (or alongside) sending.
    GA_MEASUREMENT_ID: process.env.GA_MEASUREMENT_ID || '',
    GA_ADS_ID: process.env.GA_ADS_ID || 'AW-958770124',
    GA_DEBUG: process.env.GA_DEBUG || 'false',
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
    ];
  },
};

module.exports = nextConfig;
