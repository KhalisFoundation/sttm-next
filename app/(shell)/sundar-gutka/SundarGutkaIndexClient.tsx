'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/SundarGutka/NextSundarGutka'), { ssr: false, loading: () => null });

export default function SundarGutkaIndexClient() {
  return <Comp />;
}
