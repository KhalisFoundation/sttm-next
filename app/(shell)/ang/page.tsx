import React from 'react';
import type { Metadata } from 'next';
import AngClient from './AngClient';
import { angMetadata } from '@/util/link-preview';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  return angMetadata(await searchParams);
}

export default function AngRoute() {
  return <AngClient />;
}
