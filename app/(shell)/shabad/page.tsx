import React from 'react';
import type { Metadata } from 'next';
import ShabadClient from './ShabadClient';
import { shabadMetadata } from '@/util/link-preview';

// Server-side rich link preview: crawlers get the shabad's opening verse +
// translation (with the STTM logo image); the viewer itself renders client-side
// via ShabadClient.
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  return shabadMetadata(await searchParams);
}

export default function ShabadRoute() {
  return <ShabadClient />;
}
