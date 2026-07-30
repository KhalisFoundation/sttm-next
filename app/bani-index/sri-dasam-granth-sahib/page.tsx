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

export default function SriDasamGranthSahibRoute() {
  return <NextGranthIndex title="Index - Sri Dasam Granth Sahib Ji - SikhiToTheMax" pathname="/index/sri-dasam-granth-sahib" />;
}
