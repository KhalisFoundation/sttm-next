'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextAng = dynamic(
  () => import('@/pages/Ang/NextAng'),
  {
    ssr: false,
    loading: () => null,
  }
);

export default function AngRoute() {
  return <NextAng />;
}
