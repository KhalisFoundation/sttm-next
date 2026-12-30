'use client';

import React from 'react';
import Layout from '@/components/Layout';
import { AmritKeertanShabads } from '@/pages/AmritKeertanShabads';
import BaaniPageLayout from '@/components/BaaniPageLayout';

export default function NextAmritKeertanShabads() {
  return (
    <Layout title="Amrit Keertan shabads - SikhiToTheMax">
      <BaaniPageLayout>
        <AmritKeertanShabads />
      </BaaniPageLayout>
    </Layout>
  );
}
