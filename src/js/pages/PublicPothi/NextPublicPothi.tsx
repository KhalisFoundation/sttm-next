'use client';

import React from 'react';
import Layout from '@/components/Layout';
import PublicPothiFolder from '@/pages/PublicPothi/PublicPothiFolder';
import BaaniPageLayout from '@/components/BaaniPageLayout';

interface Props {
  ownerId: string;
  folderId: string;
}

export default function NextPublicPothi({ ownerId, folderId }: Props) {
  return (
    <Layout title="Shared Pothi - SikhiToTheMax">
      <BaaniPageLayout showMeta={false}>
        <PublicPothiFolder ownerId={ownerId} folderId={folderId} />
      </BaaniPageLayout>
    </Layout>
  );
}
