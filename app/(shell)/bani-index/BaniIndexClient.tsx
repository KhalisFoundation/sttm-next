'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/BaniIndex/NextBaniIndex'), { ssr: false, loading: () => null });

export default function BaniIndexClient() {
  return <Comp />;
}
