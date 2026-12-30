'use client';

import React from 'react';
import dynamic from 'next/dynamic';

// Client-only boundary for the shabad viewer. Kept in its own 'use client' file
// so app/shabad/page.tsx can stay a Server Component and export generateMetadata
// (next/dynamic with ssr:false isn't allowed in a Server Component).
const NextShabad = dynamic(() => import('@/pages/Shabad/NextShabad'), {
  ssr: false,
  loading: () => null,
});

export default function ShabadClient() {
  return <NextShabad />;
}
