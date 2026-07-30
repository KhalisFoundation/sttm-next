'use client';

import React, { use } from 'react';
import dynamic from 'next/dynamic';

const NextShabadReview = dynamic(
  () => import('@/components/ShabadReview/NextShabadReview'),
  {
    ssr: false,
    loading: () => null,
  },
);

interface PageProps {
  params: Promise<{ shabadId: string }>;
}

export default function ReviewShabadRoute({ params }: PageProps) {
  const { shabadId } = use(params);
  return <NextShabadReview shabadId={shabadId} />;
}
