'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextSync = dynamic(() => import('@/pages/Sync/NextSync'), {
  ssr: false,
  loading: () => null,
});

export default function SyncRoute() {
  return <NextSync />;
}
