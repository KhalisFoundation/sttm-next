import React from 'react';
import BhaiGurdasVaaranClient from './BhaiGurdasVaaranClient';
import { staticMetadata } from '@/util/link-preview';

export const metadata = staticMetadata('Bhai Gurdas Ji Vaaran — Index', 'Index of Bhai Gurdas Ji Vaaran on SikhiToTheMax.');

export default function Page() {
  return <BhaiGurdasVaaranClient />;
}
