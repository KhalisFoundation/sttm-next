import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import Script from 'next/script';
import { GaPageView } from '@/components/GaPageView';
import { Providers } from './providers';
import { INITIAL_THEME_SCRIPT, STORAGE_FALLBACK_SCRIPT } from '../common/constants';
import '@khalisfoundation/sikhi-ui/styles.css';
import '../src/scss/style.scss';

export const metadata: Metadata = {
  // Resolves relative image/URL fields (e.g. the OG image below, and per-page
  // metadata) to absolute URLs — link-preview crawlers require absolute image
  // URLs, so without this the preview image silently fails to load.
  metadataBase: new URL('https://www.sikhitothemax.org'),
  title: 'SikhiToTheMax',
  description: 'SikhiToTheMax - Search Gurbani by First Letter',
  icons: {
    icon: '/favicon.ico',
    apple: '/assets/images/sttm_icon.png',
  },
  manifest: '/manifest.json',
  openGraph: {
    type: 'website',
    url: 'https://www.sikhitothemax.org',
    siteName: 'SikhiToTheMax',
    title: 'SikhiToTheMax',
    description: 'SikhiToTheMax - Search Gurbani by First Letter',
    images: [
      {
        url: '/assets/images/sttm_banner.png',
        width: 1500,
        height: 1000,
        alt: 'SikhiToTheMax',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@khalisfound',
    creator: '@khalisfound',
    title: 'SikhiToTheMax',
    description: 'SikhiToTheMax - Search Gurbani by First Letter',
    images: ['/assets/images/sttm_banner.png'],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black',
    title: 'STTM',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: STORAGE_FALLBACK_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: INITIAL_THEME_SCRIPT }} />
        <link rel="preconnect" href="//api.banidb.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="//api.banidb.com" />
        {/* <link
          href="/assets/css/vendor/foundation.min.css?v=6.2.4"
          rel="stylesheet"
        /> */}
        <link
          href="https://fonts.googleapis.com/css?family=Muli:300&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css?family=Lato&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Baloo+Paaji+2:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <link
          rel="preload"
          href="/assets/fonts/AnmolLipiSG.ttf?v=1"
          as="font"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/assets/fonts/GurbaniAkharHeavyTrue.ttf?v=1"
          as="font"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <Providers>{children}</Providers>

        {/* Google Ads (AW) conversion tag — kept as-is. */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=AW-958770124"
          strategy="afterInteractive"
        />
        {/* Ads (AW) config + GA4 config. GA4 uses a DEDICATED sttm-next property
            set by NEXT_PUBLIC_GA_ID (never sttm-web's); unset = not configured
            (fail-safe). send_page_view:false — GaPageView below owns page_view
            (so it doesn't depend on GA4 Enhanced Measurement). The dead
            Universal Analytics tracker (UA-47386101-5) was removed. */}
        <Script id="gtag-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'AW-958770124');
            ${process.env.NEXT_PUBLIC_GA_ID
              ? `gtag('config', '${process.env.NEXT_PUBLIC_GA_ID}', { send_page_view: false });`
              : ''}
          `}
        </Script>

        {/* GA4 page_view on initial load + every SPA route change. */}
        {process.env.NEXT_PUBLIC_GA_ID && (
          <Suspense fallback={null}>
            <GaPageView />
          </Suspense>
        )}

        {/* Freshworks widget */}
        <Script id="freshworks-init" strategy="lazyOnload">
          {`
            window.fwSettings={ 'widget_id':63000000151 };
            !function(){if("function"!=typeof window.FreshworksWidget){var n=function(){n.q.push(arguments)};n.q=[],window.FreshworksWidget=n}}()
            window.FreshworksWidget('hide', 'launcher');
          `}
        </Script>
        <Script
          src="https://widget.freshworks.com/widgets/63000000151.js"
          strategy="lazyOnload"
        />

        <noscript>
          <div className="error-message">
            <div>
              <h3>JavaScript is essential to use our website. Kindly enable it.</h3>
              <section>
                We&apos;re sorry for the inconvenience. Follow the instructions{' '}
                <a
                  href="https://www.enable-javascript.com"
                  target="_blank"
                  rel="noreferrer nofollow"
                >
                  here
                </a>{' '}
                if you&apos;re confused how to enable JavaScript.
              </section>
            </div>
          </div>
        </noscript>
      </body>
    </html>
  );
}
