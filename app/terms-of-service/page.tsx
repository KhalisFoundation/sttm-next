'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const NextTermsOfService = dynamic(
  () => import('@/pages/TermsOfService/NextTermsOfService'),
  {
    ssr: false,
    loading: () => null,
  }
);

export default function TermsOfServiceRoute() {
  return <NextTermsOfService />;
}
