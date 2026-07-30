'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextGranthIndex = dynamic(
  () => import('@/pages/GranthIndex/NextGranthIndex'),
  {
    ssr: false,
    loading: () => null,
  }
);

export default function SriGuruGranthSahibRoute() {
  return <NextGranthIndex title="Index - Sri Guru Granth Sahib Ji - SikhiToTheMax" pathname="/index/sri-guru-granth-sahib" />;
}
