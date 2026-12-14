'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/FavouriteShabads/NextFavouriteShabads'), { ssr: false, loading: () => null });

export default function FavouriteShabadsClient() {
  return <Comp />;
}
