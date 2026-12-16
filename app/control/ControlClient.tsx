'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useOfflinePages } from '@/hooks/use-offline-pages';

const Comp = dynamic(() => import('@/pages/WebController/NextWebController'), { ssr: false, loading: () => null });

export default function ControlClient() {
  useOfflinePages();
  return <Comp />;
}
