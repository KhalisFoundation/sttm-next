'use client';

import React from 'react';
import Layout from '@/components/Layout';
import GranthIndex from '@/pages/GranthIndex';

interface Props {
  title: string;
  pathname: string;
}

export default function NextGranthIndex({ title }: Props) {
  return (
    <Layout title={title}>
      <GranthIndex />
    </Layout>
  );
}
