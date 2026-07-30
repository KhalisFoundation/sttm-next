'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextMyPothi = dynamic(() => import('@/pages/MyPothi/NextMyPothi'), {
  ssr: false,
  loading: () => null,
});

export default function MyPothiRoute() {
  return <NextMyPothi />;
}
