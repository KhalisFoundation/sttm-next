import React from 'react';
import FavouriteShabadsClient from './FavouriteShabadsClient';
import { privateMetadata } from '@/util/link-preview';

export const metadata = privateMetadata('Favourite Shabads');

export default function Page() {
  return <FavouriteShabadsClient />;
}
