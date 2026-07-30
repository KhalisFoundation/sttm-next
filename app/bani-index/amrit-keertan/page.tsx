'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextAmritKeertanIndex = dynamic(
  () => import('@/pages/AmritKeertanIndex/NextAmritKeertanIndex'),
  {
    ssr: false,
    loading: () => null,
  }
);

export default function AmritKeertanRoute() {
  return <NextAmritKeertanIndex />;
}
