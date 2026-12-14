import React from 'react';
import AboutClient from './AboutClient';
import { staticMetadata } from '@/util/link-preview';

export const metadata = staticMetadata('About', 'About SikhiToTheMax — free Gurbani search and reading by the Khalis Foundation.');

export default function Page() {
  return <AboutClient />;
}
