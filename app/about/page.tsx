'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextAbout = dynamic(() => import('@/pages/About/NextAbout'), {
  ssr: false,
  loading: () => null,
});

export default function AboutRoute() {
  return <NextAbout />;
}
