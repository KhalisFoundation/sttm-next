'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';
import Layout from '@/components/Layout';
import Hukamnama from '@/pages/Hukamnama';
import BaaniPageLayout from '@/components/BaaniPageLayout';

export default function NextHukamnama() {
  const searchParams = useSearchParams();
  const date = searchParams.get('date') || 'today';

  return (
    <Layout title="Hukamnama - SikhiToTheMax">
      <BaaniPageLayout>
        <Hukamnama date={date} />
      </BaaniPageLayout>
    </Layout>
  );
}
