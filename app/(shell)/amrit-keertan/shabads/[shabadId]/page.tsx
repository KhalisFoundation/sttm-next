import React from 'react';
import type { Metadata } from 'next';
import AmritKeertanShabadsClient from './AmritKeertanShabadsClient';
import { amritKeertanMetadata } from '@/util/link-preview';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ shabadId: string }>;
}): Promise<Metadata> {
  return amritKeertanMetadata((await params).shabadId);
}

export default function AmritKeertanShabadsRoute() {
  return <AmritKeertanShabadsClient />;
}
