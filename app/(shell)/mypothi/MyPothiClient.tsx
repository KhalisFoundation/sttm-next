'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/MyPothi/NextMyPothi'), { ssr: false, loading: () => null });

export default function MyPothiClient() {
  return <Comp />;
}
