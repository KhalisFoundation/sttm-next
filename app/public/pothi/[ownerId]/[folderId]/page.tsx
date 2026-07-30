'use client';

import React, { use } from 'react';
import dynamic from 'next/dynamic';

const NextPublicPothi = dynamic(
  () => import('@/pages/PublicPothi/NextPublicPothi'),
  {
    ssr: false,
    loading: () => null,
  },
);

interface PageProps {
  // Public folders are keyed by (ownerId, folderId) — folder ids are only
  // unique per user, so the share link carries both segments.
  params: Promise<{ ownerId: string; folderId: string }>;
}

export default function PublicPothiRoute({ params }: PageProps) {
  const { ownerId, folderId } = use(params);
  return <NextPublicPothi ownerId={ownerId} folderId={folderId} />;
}
