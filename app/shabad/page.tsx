'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextShabad = dynamic(
  () => import('@/pages/Shabad/NextShabad'),
  {
    ssr: false,
    loading: () => null,
  }
);

export default function ShabadRoute() {
  return <NextShabad />;
}
