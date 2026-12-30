'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/Sync/NextSync'), { ssr: false, loading: () => null });

export default function SyncClient({ code }: { code?: string }) {
  return <Comp code={code} />;
}
