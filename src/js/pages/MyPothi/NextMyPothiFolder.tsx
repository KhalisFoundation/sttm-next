'use client';

import React from 'react';
import Layout from '@/components/Layout';
import MyPothiFolder from '@/pages/MyPothi/MyPothiFolder';
import BaaniPageLayout from '@/components/BaaniPageLayout';

interface Props {
  folderId: string;
}

export default function NextMyPothiFolder({ folderId }: Props) {
  return (
    <Layout title="My Pothi - SikhiToTheMax">
      <BaaniPageLayout showMeta={false}>
        <MyPothiFolder folderId={folderId} />
      </BaaniPageLayout>
    </Layout>
  );
}
