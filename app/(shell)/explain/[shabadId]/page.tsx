import React from 'react';
import type { Metadata } from 'next';
import ExplainClient from './ExplainClient';
import { explainMetadata } from '@/util/link-preview';

// /explain/<shabadId> — the full-article view of a Khalis AI explanation.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ shabadId: string }>;
}): Promise<Metadata> {
  return explainMetadata((await params).shabadId);
}

export default function ExplainRoute() {
  return <ExplainClient />;
}
