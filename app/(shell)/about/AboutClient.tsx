'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/About/NextAbout'), { ssr: false, loading: () => null });

export default function AboutClient() {
  return <Comp />;
}
