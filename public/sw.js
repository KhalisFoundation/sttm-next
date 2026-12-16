/* eslint-disable no-restricted-globals -- a service worker's global is `self` */
// Lets the site work without internet for what's already been read on this
// device: pages opened before, and the Gurbani they showed. A page never
// opened shows an offline page instead. The Bani Controller and Sangat Sync
// pages keep working without internet, so a phone on a Gurdwara's Wi-Fi with
// no internet can still reach the desktop over the local network.
//
// Pages and Gurbani come from the network first, so a device with internet
// always gets the latest; the saved copy is used only when the network fails
// or is too slow. Nothing else is touched: searches, sign-in, Khalis AI, sync
// sessions, audio and the site's API go to the network as if there were no
// service worker. Pages for one reader (their favourites and Pothis) aren't
// saved.

const VERSION = 'v2';
const PAGES = `sttm-pages-${VERSION}`;
const ASSETS = `sttm-assets-${VERSION}`;
const GURBANI = `sttm-gurbani-${VERSION}`;
const SHELL = `sttm-shell-${VERSION}`;
const CACHES = [PAGES, ASSETS, GURBANI, SHELL];

// Past this, the saved copy is used. A Wi-Fi with no internet often leaves
// requests hanging rather than failing.
const NETWORK_WAIT_MS = 4000;

// The most kept of each; the oldest go first. A shabad's Gurbani is a few
// tens of KB, a page a few KB more. The site's files are a few hundred per
// deploy, and each deploy's new ones push out the oldest.
const MAX_PAGES = 200;
const MAX_GURBANI = 500;
const MAX_ASSETS = 600;

const OFFLINE_PAGE = '/offline.html';

// Pages saved by path alone: any code or address after it is the same page.
const SYNC_PAGES = ['/control', '/sync'];
// Pages never saved: the site's API, and pages for one reader.
const NOT_SAVED = ['/api', '/user', '/mypothi'];
// Where Gurbani comes from (BaniDB, and STTM's ceremonies). Searches and
// random shabads aren't Gurbani to keep.
const GURBANI_HOSTS = ['api.banidb.com', 'api.sikhitothemax.org', 'stgapi.sikhitothemax.org'];
const GURBANI_PATHS = [
  /^\/v2\/(shabads|banis|angs|amritkeertan|hukamnamas|raags|writers|sources)(\/|$)/,
  /^\/ceremonies(\/|$)/,
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

const under = (pathname, prefixes) =>
  prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

const isSavedPage = (url) => url.origin === self.location.origin && !under(url.pathname, NOT_SAVED);

// How a request is handled: 'page', 'asset', 'gurbani', or null (left to the
// network).
function route(request) {
  if (request.method !== 'GET') return null;
  const url = new URL(request.url);
  if (request.mode === 'navigate') return isSavedPage(url) ? 'page' : null;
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

// A page is saved by its address without what's after `#`; the Controller
// and Sangat Sync by their path alone.
function pageKey(href) {
  const url = new URL(href);
  const syncPage = SYNC_PAGES.find((page) => under(url.pathname, [page]));
  return syncPage ? `${url.origin}${syncPage}` : `${url.origin}${url.pathname}${url.search}`;
}

// Drops the oldest entries past `max` (a cache lists its keys oldest first).
async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((key) => cache.delete(key)));
}

async function save(cacheName, key, response, max) {
  const cache = await caches.open(cacheName);
  // Saved again moves it to the end, as the newest.
  await cache.delete(key);
  await cache.put(key, response);
  if (max) await trim(cacheName, max);
}

const isPage = (response) =>
  response.ok && (response.headers.get('Content-Type') || '').includes('text/html');

// The network, but not past NETWORK_WAIT_MS. A response that arrives later
// still updates the saved copy. Then the saved copy, then `fallback`.
function networkFirst({ cacheName, request, key, max, keep, fallback }) {
  const network = fetch(request).then(async (response) => {
    if (keep(response)) await save(cacheName, key, response.clone(), max);
    return response;
  });
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT_MS, null));
  return Promise.race([network.catch(() => null), timeout]).then(async (response) => {
    if (response) return response;
    const saved = await caches.match(key, { cacheName });
    if (saved) return saved;
    return network.catch(async (error) => {
      const other = fallback && (await fallback());
      if (other) return other;
      throw error;
    });
  });
}

// Hashed and versioned files never change: the saved copy, else the network.
async function cacheFirst(request) {
  const saved = await caches.match(request, { cacheName: ASSETS });
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque')
    await save(ASSETS, request, response.clone(), MAX_ASSETS);
  return response;
}

const offlinePage = () => caches.match(OFFLINE_PAGE, { cacheName: SHELL });

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.add(OFFLINE_PAGE))
      .then(() => self.skipWaiting()),
  );
});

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
  if (how === 'page') {
    event.respondWith(
      networkFirst({
        cacheName: PAGES,
        request,
        key: pageKey(request.url),
        max: MAX_PAGES,
        keep: isPage,
        fallback: offlinePage,
      }),
    );
  } else if (how === 'asset') {
    event.respondWith(cacheFirst(request));
  } else if (how === 'gurbani') {
    event.respondWith(
      networkFirst({
        cacheName: GURBANI,
        request,
        key: request.url,
        max: MAX_GURBANI,
        keep: (response) => response.ok,
      }),
    );
  }
});

// The page lists what it loaded before this worker took over (its first
// visit), so all of it is saved: { type: 'save', page, assets: [urls] }. Pages
// the reader moves to inside the site come as { type: 'save', page }: those
// moves don't load the page itself. One already saved isn't loaded again (it's
// refreshed whenever it's opened directly).
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type !== 'save') return;
  event.waitUntil(
    (async () => {
      if (typeof data.page === 'string' && isSavedPage(new URL(data.page))) {
        const key = pageKey(data.page);
        if (!(await caches.match(key, { cacheName: PAGES }))) {
          const response = await fetch(data.page).catch(() => null);
          if (response && isPage(response)) await save(PAGES, key, response, MAX_PAGES);
        }
      }
      for (const href of Array.isArray(data.assets) ? data.assets : []) {
        const request = new Request(href, {
          mode: new URL(href).origin === self.location.origin ? 'same-origin' : 'no-cors',
        });
        if (await caches.match(request, { cacheName: ASSETS })) continue;
        const response = await fetch(request).catch(() => null);
        if (response && (response.ok || response.type === 'opaque'))
          await save(ASSETS, request, response, MAX_ASSETS);
      }
    })(),
  );
});
