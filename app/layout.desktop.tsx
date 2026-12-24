// Root layout for the desktop build (see `desktopPages` in next.config.js):
// the site's layout without analytics, ads or the help widget, because phones
// open these pages from the desktop, often with no internet.
import React from 'react';
import type { Metadata } from 'next';
import { Providers } from './providers';
import { INITIAL_THEME_SCRIPT } from '../common/constants';
import '@khalisfoundation/sikhi-ui/styles.css';
import '../src/scss/style.scss';

export const metadata: Metadata = {
  title: 'SikhiToTheMax',
  icons: { icon: '/favicon.ico' },
};

export default function DesktopLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INITIAL_THEME_SCRIPT }} />
        <link rel="preload" href="/assets/fonts/AnmolLipiSG.ttf?v=1" as="font" crossOrigin="anonymous" />
        <link rel="preload" href="/assets/fonts/GurbaniAkharHeavyTrue.ttf?v=1" as="font" crossOrigin="anonymous" />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
