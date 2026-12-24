'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/Help/NextHelp'), { ssr: false, loading: () => null });

export default function HelpClient() {
  return <Comp />;
}
