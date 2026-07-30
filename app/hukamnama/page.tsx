'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextHukamnama = dynamic(
  () => import('@/pages/Hukamnama/NextHukamnama'),
  {
    ssr: false,
    loading: () => null,
  }
);

export default function HukamnamaRoute() {
  return <NextHukamnama />;
}
