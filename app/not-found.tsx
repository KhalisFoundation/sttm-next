'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextNotFound = dynamic(
  () => import('@/pages/NotFound/NextNotFound'),
  {
    ssr: false,
    loading: () => null,
  }
);

export default function NotFoundRoute() {
  return <NextNotFound />;
}
