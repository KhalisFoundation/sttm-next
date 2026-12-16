'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useOfflinePages } from '@/hooks/use-offline-pages';

const NextWebController = dynamic(
  () => import('@/pages/WebController/NextWebController'),
  { ssr: false, loading: () => null },
);

export default function ControlNamespaceClient() {
  useOfflinePages();
  return <NextWebController />;
}
