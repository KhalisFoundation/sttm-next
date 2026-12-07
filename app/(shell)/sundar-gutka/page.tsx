import React from 'react';
import SundarGutkaIndexClient from './SundarGutkaIndexClient';
import { staticMetadata } from '@/util/link-preview';

export const metadata = staticMetadata('Sundar Gutka', 'Read the Nitnem Banis from the Sundar Gutka on SikhiToTheMax.');

export default function Page() {
  return <SundarGutkaIndexClient />;
}
