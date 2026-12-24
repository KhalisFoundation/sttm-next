'use client';

import React, { useEffect } from 'react';
import Layout from '@/components/Layout';
import SundarGutka from '@/pages/SundarGutka';
import BaaniPageLayout from '@/components/BaaniPageLayout';
import { updateSmartAppBannerMetaTags } from '@/util';

export default function NextSundarGutkaBaani() {
  useEffect(() => {
    updateSmartAppBannerMetaTags({
      appIdApple: '431446112',
      appIdGoogle: 'com.WahegurooNetwork.SundarGutka',
      appIconPath: '/assets/images/sundar-gutka-flat-icon.png',
    });
  }, []);

  return (
    <Layout title="Sundar Gutka - SikhiToTheMax">
      <BaaniPageLayout>
        <SundarGutka />
      </BaaniPageLayout>
    </Layout>
  );
}
