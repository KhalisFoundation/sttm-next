'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextSundarGutka = dynamic(
  () => import('@/pages/SundarGutka/NextSundarGutka'),
  {
    ssr: false,
    loading: () => null,
  }
);

export default function SundarGutkaRoute() {
  return <NextSundarGutka />;
}
