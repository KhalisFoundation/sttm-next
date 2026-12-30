'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import NotFound from '../../../not-found';

const NextExplain = dynamic(() => import('@/pages/Explain/NextExplain'), {
  ssr: false,
  loading: () => null,
});

export default function ExplainClient() {
  const params = useParams<{ shabadId: string }>();
  const shabadId = Number(params?.shabadId);
  if (!Number.isSafeInteger(shabadId) || shabadId <= 0) return <NotFound />;
  return <NextExplain shabadId={shabadId} />;
}
