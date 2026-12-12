import React from 'react';
import SriDasamGranthSahibClient from './SriDasamGranthSahibClient';
import { staticMetadata } from '@/util/link-preview';

export const metadata = staticMetadata(
  'Sri Dasam Granth Sahib Ji — Index',
  'Index of Sri Dasam Granth Sahib Ji on SikhiToTheMax.',
);

export default function Page() {
  return <SriDasamGranthSahibClient />;
}
