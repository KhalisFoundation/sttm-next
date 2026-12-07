'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import Layout from '@/components/Layout';
import WebControllerPage from '@/pages/WebController';
import { TEXTS } from '@/constants';

export default function NextWebController() {
  const pathname = usePathname();

  const codeRegex = /[A-Za-z]{3}-[A-Za-z]{3}/;
  const segments = pathname.split('/');
  const rawNamespace = segments[2] || '';
  const namespaceString = codeRegex.test(rawNamespace) ? rawNamespace : '';

  return (
    <Layout title={`${TEXTS.CONTROLLER} - SikhiToTheMax`}>
      <WebControllerPage namespaceString={namespaceString} />
    </Layout>
  );
}
