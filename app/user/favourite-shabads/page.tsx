'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextFavouriteShabads = dynamic(
  () => import('@/pages/FavouriteShabads/NextFavouriteShabads'),
  {
    ssr: false,
    loading: () => null,
  }
);

export default function FavouriteShabadsRoute() {
  return <NextFavouriteShabads />;
}
