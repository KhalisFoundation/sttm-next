'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/AmritKeertanIndex/NextAmritKeertanIndex'), { ssr: false, loading: () => null });

export default function AmritKeertanIndexClient() {
  return <Comp />;
}
