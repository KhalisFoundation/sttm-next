'use client';

import { useSaveVisitedPages } from '@/hooks/use-offline-pages';

// Saves each page the reader opens, for reading without internet. Rendered
// inside <Suspense>: it reads the address's query.
export function SaveVisitedPages() {
  useSaveVisitedPages();
  return null;
}
