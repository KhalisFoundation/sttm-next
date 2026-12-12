'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextHome = dynamic(() => import('@/pages/Home/NextHome'), {
  ssr: false,
  loading: () => null,
});

export default function HomeRoute() {
  return <NextHome />;
}
