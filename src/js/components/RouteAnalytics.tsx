'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { trackPageView } from '@/util/analytics';

/**
 * Fires a GA4 page_view on every client-side navigation. The app-router SPA does
 * not emit pageviews for client navigations on its own, and gtag is configured
 * with `send_page_view: false`, so this is the single source of pageviews.
 *
 * Mounted once in app/layout.tsx (inside <Suspense>, required by useSearchParams).
 */
export default function RouteAnalytics(): null {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pathname) return;
    const query = searchParams?.toString();
    trackPageView(query ? `${pathname}?${query}` : pathname);
  }, [pathname, searchParams]);

  return null;
}
