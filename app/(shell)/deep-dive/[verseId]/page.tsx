'use client';

import React, { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import NotFound from '../../../not-found';
import { parseVerseIds } from '@/pages/DeepDive/parse-verse-ids';

const NextDeepDive = dynamic(() => import('@/pages/DeepDive/NextDeepDive'), {
  ssr: false,
  loading: () => null,
});

// /deep-dive/<verseIds>?shabad=<id> — one verse id, or several joined by
// commas — the selected lines read in the light of their Shabad, with the
// Shabads that reinforce or develop what they teach. The optional `shabad` is
// the Shabad the lines belong to, which a link from the reading pane knows;
// with it the lines' Gurmukhi shows before the deep dive answers.
function DeepDiveRoute() {
  const params = useParams<{ verseId: string }>();
  const searchParams = useSearchParams();
  const verseIds = parseVerseIds(params?.verseId);
  if (!verseIds) return <NotFound />;
  const shabad = Number(searchParams.get('shabad'));
  const shabadHint = Number.isSafeInteger(shabad) && shabad > 0 ? shabad : null;
  return <NextDeepDive verseIds={verseIds} shabadHint={shabadHint} />;
}

// useSearchParams needs a Suspense boundary above it for the static shell.
export default function DeepDivePage() {
  return (
    <Suspense fallback={null}>
      <DeepDiveRoute />
    </Suspense>
  );
}
