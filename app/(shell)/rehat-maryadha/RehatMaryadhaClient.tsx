'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/RehatMaryadha/NextRehatMaryadha'), { ssr: false, loading: () => null });

export default function RehatMaryadhaClient() {
  return <Comp />;
}
