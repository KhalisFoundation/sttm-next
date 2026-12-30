'use client';

import React, { use } from 'react';
import dynamic from 'next/dynamic';

const NextMyPothiFolder = dynamic(
  () => import('@/pages/MyPothi/NextMyPothiFolder'),
  { ssr: false, loading: () => null },
);

export default function MyPothiFolderClient({
  params,
}: {
  params: Promise<{ folderId: string }>;
}) {
  const { folderId } = use(params);
  return <NextMyPothiFolder folderId={folderId} />;
}
