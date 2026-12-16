'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useOfflinePages } from '@/hooks/use-offline-pages';

const Comp = dynamic(() => import('@/pages/Sync/NextSync'), { ssr: false, loading: () => null });

export default function SyncClient({ code }: { code?: string }) {
  useOfflinePages();
  return <Comp code={code} />;
}
