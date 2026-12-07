import React from 'react';
import SyncClient from '../SyncClient';
import { privateMetadata } from '@/util/link-preview';

export const metadata = privateMetadata('Sangat Sync');

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <SyncClient code={code} />;
}
