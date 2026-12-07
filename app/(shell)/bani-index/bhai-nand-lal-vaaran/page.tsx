import React from 'react';
import BhaiNandLalVaaranClient from './BhaiNandLalVaaranClient';
import { staticMetadata } from '@/util/link-preview';

export const metadata = staticMetadata('Bhai Nand Lal Ji Vaaran — Index', 'Index of Bhai Nand Lal Ji Vaaran on SikhiToTheMax.');

export default function Page() {
  return <BhaiNandLalVaaranClient />;
}
