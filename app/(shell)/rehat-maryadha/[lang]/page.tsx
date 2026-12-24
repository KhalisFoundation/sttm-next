import React from 'react';
import RehatMaryadhaLangClient from './RehatMaryadhaLangClient';
import { staticMetadata } from '@/util/link-preview';

export const metadata = staticMetadata(
  'Sikh Rehat Maryada',
  'The Sikh Rehat Maryada (Code of Conduct) on SikhiToTheMax.',
);

export default function Page() {
  return <RehatMaryadhaLangClient />;
}
