import { useEffect } from 'react';

// The pages that open without internet (public/sw.js). Each gets its own
// service worker registration, so no other page is ever controlled by it.
export const OFFLINE_PAGE_SCOPES = ['/control', '/sync'] as const;

// Where a page's own files and fonts come from.
const SAVED_ORIGINS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

// What this page loaded before the service worker took over (its first visit),
// for the worker to save. Later loads go through the worker and are saved by it.
export function loadedAssets(entries: { name: string }[], origin: string): string[] {
  return entries
    .map((entry) => entry.name)
    .filter((href) => {
      const url = new URL(href);
      if (url.origin === origin)
        return (
          url.pathname.startsWith('/_next/static/') ||
          url.pathname.startsWith('/assets/') ||
          url.pathname === '/favicon.ico'
        );
      return SAVED_ORIGINS.includes(url.origin);
    });
}

/**
 * Lets the Bani Controller and Sangat Sync pages open without internet, so a
 * phone on a Gurdwara's Wi-Fi can reach the desktop over the local network
 * even when the Wi-Fi has no internet. The page has to be opened once with
 * internet first. Production builds only: the dev server's files change on
 * every edit.
 */
export function useOfflinePages() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const save = (registration: ServiceWorkerRegistration) => {
      const page = `${location.origin}${location.pathname}`;
      const assets = loadedAssets(performance.getEntriesByType('resource'), location.origin);
      registration.active?.postMessage({ type: 'save', page, assets });
    };
    let later: ReturnType<typeof setTimeout> | undefined;
    Promise.all(
      OFFLINE_PAGE_SCOPES.map((scope) => navigator.serviceWorker.register('/sw.js', { scope })),
    )
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        save(registration);
        // Code the page loads lazily may still be on its way.
        later = setTimeout(() => save(registration), 10_000);
      })
      .catch(() => {
        // Offline use just isn't available (private browsing, old browser).
      });
    return () => clearTimeout(later);
  }, []);
}
