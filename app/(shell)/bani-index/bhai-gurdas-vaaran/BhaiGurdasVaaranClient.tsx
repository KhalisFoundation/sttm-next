'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/BhaiGurdasVaaranIndex/NextBhaiGurdasVaaranIndex'), { ssr: false, loading: () => null });

export default function BhaiGurdasVaaranClient() {
  return <Comp />;
}
