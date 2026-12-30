'use client';

import React, { use } from 'react';
import dynamic from 'next/dynamic';

const NextPublicPothi = dynamic(
  () => import('@/pages/PublicPothi/NextPublicPothi'),
  { ssr: false, loading: () => null },
);

export default function PublicPothiClient({
  params,
}: {
  params: Promise<{ ownerId: string; folderId: string }>;
}) {
  const { ownerId, folderId } = use(params);
  return <NextPublicPothi ownerId={ownerId} folderId={folderId} />;
}
