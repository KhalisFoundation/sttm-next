import React from 'react';
import BaniIndexClient from './BaniIndexClient';
import { staticMetadata } from '@/util/link-preview';

export const metadata = staticMetadata('Bani Index', 'Browse Banis, Shabads, and Vaaran on SikhiToTheMax.');

export default function Page() {
  return <BaniIndexClient />;
}
