'use client';

import React from 'react';
import Layout from '@/components/Layout';
import Explain from '@/pages/Explain';

export default function NextExplain({ shabadId }: { shabadId: number }) {
  // The page names itself after the first line once it is known
  // (see pages/Explain); the id never shows.
  return (
    <Layout title="Shabad explained - SikhiToTheMax">
      <Explain shabadId={shabadId} />
    </Layout>
  );
}
