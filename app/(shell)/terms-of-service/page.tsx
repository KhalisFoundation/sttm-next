import React from 'react';
import TermsOfServiceClient from './TermsOfServiceClient';
import { staticMetadata } from '@/util/link-preview';

export const metadata = staticMetadata('Terms of Service', 'Terms of Service for SikhiToTheMax.');

export default function Page() {
  return <TermsOfServiceClient />;
}
