import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

// Scopes an earlier version registered the worker for; it covers the whole
// site now.
const OLD_SCOPES = ['/control', '/sync'];

// Where a page's own files and fonts come from.
const SAVED_ORIGINS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

// The dev server's files change on every edit.
const enabled = () => process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator;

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

const save = (message: { page: string; assets?: string[] }) =>
  navigator.serviceWorker.ready.then((registration) =>
    registration.active?.postMessage({ type: 'save', ...message }),
  );

/**
 * Lets the site work without internet for what's been read on this device
 * (public/sw.js), including the Bani Controller and Sangat Sync, so a phone on
 * a Gurdwara's Wi-Fi can reach the desktop over the local network even when
 * the Wi-Fi has no internet. A page has to be opened once with internet first.
 * Production builds only.
 */
export function useOfflinePages() {
  useEffect(() => {
    if (!enabled()) return;
    let later: ReturnType<typeof setTimeout> | undefined;
    const everything = () =>
      save({
        page: location.href,
        assets: loadedAssets(performance.getEntriesByType('resource'), location.origin),
      });
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) =>
        registrations
          .filter((registration) => OLD_SCOPES.includes(new URL(registration.scope).pathname))
          .forEach((registration) => void registration.unregister()),
      )
      .then(() => navigator.serviceWorker.register('/sw.js', { scope: '/' }))
      .then(() => everything())
      .then(() => {
        // Code the page loads lazily may still be on its way.
        later = setTimeout(() => void everything(), 10_000);
      })
      .catch(() => {
        // Offline use just isn't available (private browsing, old browser).
      });
    return () => clearTimeout(later);
  }, []);
}

/**
 * Saves each page the reader moves to inside the site. Those moves don't load
 * the page itself (only its data), so the worker wouldn't otherwise have it
 * for opening directly without internet.
 */
export function useSaveVisitedPages() {
  const pathname = usePathname();
  const search = useSearchParams()?.toString();
  useEffect(() => {
    if (!enabled()) return;
    void save({ page: `${location.origin}${pathname}${search ? `?${search}` : ''}` }).catch(() => {});
  }, [pathname, search]);
}
