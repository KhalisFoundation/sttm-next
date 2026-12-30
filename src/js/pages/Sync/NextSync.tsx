'use client';

import React from 'react';
import Layout from '@/components/Layout';
import Sync from '@/pages/Sync';

export default function NextSync({ code }: { code?: string }) {
  return (
    <Layout title="Sync - SikhiToTheMax">
      <Sync initialCode={code} />
    </Layout>
  );
}
