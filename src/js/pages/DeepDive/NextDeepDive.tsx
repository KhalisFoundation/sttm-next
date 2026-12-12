'use client';

import React from 'react';
import Layout from '@/components/Layout';
import DeepDive from '@/pages/DeepDive';

export default function NextDeepDive({
  verseIds,
  shabadHint = null,
}: {
  verseIds: number[];
  shabadHint?: number | null;
}) {
  // The page names itself after the selected line once it is known
  // (see pages/DeepDive); ids never show.
  return (
    <Layout title="Explore Gurbani - SikhiToTheMax">
      {/* Keyed by the selection: a dive from a card is a new page, not
          the old one with new ids. */}
      <DeepDive
        key={verseIds.join(',')}
        verseIds={verseIds}
        shabadHint={shabadHint}
      />
    </Layout>
  );
}
