'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextBhaiNandLalVaaranIndex = dynamic(
  () => import('@/pages/BhaiNandLalVaaranIndex/NextBhaiNandLalVaaranIndex'),
  {
    ssr: false,
    loading: () => null,
  }
);

export default function BhaiNandLalVaaranRoute() {
  return <NextBhaiNandLalVaaranIndex />;
}
