'use client';

import React, { useEffect } from 'react';
import Layout from '@/components/Layout';
import SundarGutka from '@/pages/SundarGutka';
import { updateSmartAppBannerMetaTags } from '@/util';
import { SundarGutkaSidePanel } from '@/pages/SundarGutka/SundarGutkaSidePanel';

export default function NextSundarGutka() {
  useEffect(() => {
    updateSmartAppBannerMetaTags({
      appIdApple: '431446112',
      appIdGoogle: 'com.WahegurooNetwork.SundarGutka',
      appIconPath: '/assets/images/sundar-gutka-flat-icon.png',
    });
  }, []);

  return (
    <Layout title="Sundar Gutka - SikhiToTheMax">
      <div className="sundar-gutka-layout">
        <SundarGutkaSidePanel />
        <div className="sundar-gutka-content">
          <SundarGutka />
        </div>
      </div>
    </Layout>
  );
}
