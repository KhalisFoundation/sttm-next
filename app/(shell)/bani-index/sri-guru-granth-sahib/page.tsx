import React from 'react';
import SriGuruGranthSahibClient from './SriGuruGranthSahibClient';
import { staticMetadata } from '@/util/link-preview';

export const metadata = staticMetadata(
  'Sri Guru Granth Sahib Ji — Index',
  'Index of Sri Guru Granth Sahib Ji on SikhiToTheMax.',
);

export default function Page() {
  return <SriGuruGranthSahibClient />;
}
