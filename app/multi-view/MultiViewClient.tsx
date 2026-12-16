'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/MultiView/NextMultiView'), { ssr: false, loading: () => null });

export default function MultiViewClient() {
  return <Comp />;
}
