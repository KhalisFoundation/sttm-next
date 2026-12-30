import React from 'react';
import type { Metadata } from 'next';
import HukamnamaClient from './HukamnamaClient';
import { hukamnamaMetadata } from '@/util/link-preview';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  return hukamnamaMetadata(await searchParams);
}

export default function HukamnamaRoute() {
  return <HukamnamaClient />;
}
