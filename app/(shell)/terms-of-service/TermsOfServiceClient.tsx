'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const Comp = dynamic(() => import('@/pages/TermsOfService/NextTermsOfService'), { ssr: false, loading: () => null });

export default function TermsOfServiceClient() {
  return <Comp />;
}
