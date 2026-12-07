import React from 'react';
import HelpClient from './HelpClient';
import { staticMetadata } from '@/util/link-preview';

export const metadata = staticMetadata('Help & Support', 'Help and support for using SikhiToTheMax.');

export default function Page() {
  return <HelpClient />;
}
