import React from 'react';
import SyncClient from './SyncClient';
import { privateMetadata } from '@/util/link-preview';

export const metadata = privateMetadata('Sangat Sync');

export default function Page() {
  return <SyncClient />;
}
