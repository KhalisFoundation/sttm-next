'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextBaniIndex = dynamic(
  () => import('@/pages/BaniIndex/NextBaniIndex'),
  {
    ssr: false,
    loading: () => null,
  }
);

export default function IndexRoute() {
  return <NextBaniIndex />;
}
