import React from 'react';
import AmritKeertanIndexClient from './AmritKeertanIndexClient';
import { staticMetadata } from '@/util/link-preview';

export const metadata = staticMetadata('Amrit Keertan — Index', 'Index of Amrit Keertan on SikhiToTheMax.');

export default function Page() {
  return <AmritKeertanIndexClient />;
}
