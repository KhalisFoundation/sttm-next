'use client';

import React from 'react';
import Layout from '@/components/Layout';
import Home from '@/pages/Home';

export default function NextHome() {
  return (
    <Layout title="SikhiToTheMax" isHome>
      <Home isHome />
    </Layout>
  );
}
