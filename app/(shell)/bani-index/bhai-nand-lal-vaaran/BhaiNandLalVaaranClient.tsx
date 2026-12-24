'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/BhaiNandLalVaaranIndex/NextBhaiNandLalVaaranIndex'), { ssr: false, loading: () => null });

export default function BhaiNandLalVaaranClient() {
  return <Comp />;
}
