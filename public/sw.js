/* eslint-disable no-restricted-globals -- a service worker's global is `self` */
// Lets the Bani Controller and Sangat Sync pages open without internet, so a
// phone on a Gurdwara's Wi-Fi with no internet can still connect to the
// desktop over the local network.
//
// It's registered for those pages only (scopes /control and /sync, see
// use-offline-pages.ts), so no other page is ever controlled by it. On them it
// handles the page itself, the app's code, fonts and images, and the Gurbani
// they fetched; any other request goes to the network as if there were no
// service worker. Pages and
// Gurbani come from the network first, so a phone with internet always gets
// the latest; the saved copy is used only when the network fails or is too
// slow. A phone has to open the page once with internet for it to be saved.

const VERSION = 'v1';
const PAGES = `sttm-pages-${VERSION}`;
const ASSETS = `sttm-assets-${VERSION}`;
const GURBANI = `sttm-gurbani-${VERSION}`;
const CACHES = [PAGES, ASSETS, GURBANI];

// Past this, the saved copy is used. A Wi-Fi with no internet often leaves
// requests hanging rather than failing.
const NETWORK_WAIT_MS = 4000;

// The pages that work offline, by path prefix.
const OFFLINE_PAGES = ['/control', '/sync'];
// Where the pages' Gurbani comes from (BaniDB, and STTM's ceremonies).
const GURBANI_HOSTS = ['api.banidb.com', 'api.sikhitothemax.org', 'stgapi.sikhitothemax.org'];
const GURBANI_PATHS = [/^\/v2\/(shabads|banis|angs|amritkeertan)\b/, /^\/ceremonies\//];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

const isOfflinePage = (pathname) =>
  OFFLINE_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`));

// How a request from one of the offline pages is handled: 'page', 'asset',
// 'gurbani', or null (left to the network).
function route(request) {
  if (request.method !== 'GET') return null;
  const url = new URL(request.url);
  if (request.mode === 'navigate') {
    return url.origin === self.location.origin && isOfflinePage(url.pathname) ? 'page' : null;
  }
  if (url.origin === self.location.origin) {
    // Next.js's own data requests (RSC) stay on the network.
    if (url.searchParams.has('_rsc') || request.headers.get('RSC')) return null;
    if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/assets/'))
      return 'asset';
    if (url.pathname === '/favicon.ico' || url.pathname === '/manifest.json') return 'asset';
    return null;
  }
  if (FONT_HOSTS.includes(url.hostname)) return 'asset';
  if (GURBANI_HOSTS.includes(url.hostname) && GURBANI_PATHS.some((p) => p.test(url.pathname)))
    return 'gurbani';
  return null;
}

// The network, but not past NETWORK_WAIT_MS. A response that arrives later
// still updates the saved copy.
function networkFirst(cacheName, request, cacheKey = request) {
  const network = fetch(request).then(async (response) => {
    if (response.ok) {
      const cache = await caches.open(cacheName);
      await cache.put(cacheKey, response.clone());
    }
    return response;
  });
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT_MS, null));
  return Promise.race([network.catch(() => null), timeout]).then(async (response) => {
    if (response) return response;
    const saved = await caches.match(cacheKey, { cacheName });
    return saved || network;
  });
}

// Hashed and versioned files never change: the saved copy, else the network.
async function cacheFirst(request) {
  const saved = await caches.match(request, { cacheName: ASSETS });
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') {
    const cache = await caches.open(ASSETS);
    await cache.put(request, response.clone());
  }
  return response;
}

// A page is saved by its path: /control and /control?x=1#local=k7p2 are the
// same page.
const pageKey = (request) => {
  const url = new URL(request.url);
  return `${url.origin}${url.pathname}`;
};


self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('sttm-') && !CACHES.includes(name))
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// Decided before answering, so requests this doesn't handle never wait on it.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const how = route(request);
  if (how === 'page') event.respondWith(networkFirst(PAGES, request, pageKey(request)));
  else if (how === 'asset') event.respondWith(cacheFirst(request));
  else if (how === 'gurbani') event.respondWith(networkFirst(GURBANI, request));
});

// The page lists what it loaded before this worker took over (its first
// visit), so all of it is saved: { type: 'save', page, assets: [urls] }.
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type !== 'save') return;
  event.waitUntil(
    (async () => {
      if (typeof data.page === 'string' && isOfflinePage(new URL(data.page).pathname)) {
        const response = await fetch(data.page).catch(() => null);
        if (response && response.ok) {
          const pages = await caches.open(PAGES);
          await pages.put(pageKey(new Request(data.page)), response);
        }
      }
      const assets = await caches.open(ASSETS);
      await Promise.all(
        (Array.isArray(data.assets) ? data.assets : []).map(async (href) => {
          const request = new Request(href, {
            mode: new URL(href).origin === self.location.origin ? 'same-origin' : 'no-cors',
          });
          if (await assets.match(request)) return;
          const response = await fetch(request).catch(() => null);
          if (response && (response.ok || response.type === 'opaque'))
            await assets.put(request, response);
        }),
      );
    })(),
  );
});
