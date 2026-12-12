import React from 'react';
import type { Metadata } from 'next';
import PublicPothiClient from './PublicPothiClient';
import { publicPothiMetadata } from '@/util/link-preview';

interface PageProps {
  // Public folders are keyed by (ownerId, folderId) — folder ids are only
  // unique per user, so the share link carries both segments.
  params: Promise<{ ownerId: string; folderId: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { ownerId, folderId } = await params;
  return publicPothiMetadata(ownerId, folderId);
}

export default function PublicPothiRoute({ params }: PageProps) {
  return <PublicPothiClient params={params} />;
}
