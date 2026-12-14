'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/WebController/NextWebController'), { ssr: false, loading: () => null });

export default function ControlClient() {
  return <Comp />;
}
