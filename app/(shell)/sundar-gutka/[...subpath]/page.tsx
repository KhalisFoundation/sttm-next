import React from 'react';
import type { Metadata } from 'next';
import SundarGutkaBaaniClient from './SundarGutkaBaaniClient';
import { sundarGutkaMetadata } from '@/util/link-preview';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ subpath: string[] }>;
}): Promise<Metadata> {
  return sundarGutkaMetadata((await params).subpath ?? []);
}

export default function SundarGutkaSubRoute() {
  return <SundarGutkaBaaniClient />;
}
