'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextRehatMaryadha = dynamic(
  () => import('@/pages/RehatMaryadha/NextRehatMaryadha'),
  {
    ssr: false,
    loading: () => null,
  }
);

export default function RehatMaryadhaLangRoute() {
  return <NextRehatMaryadha />;
}
