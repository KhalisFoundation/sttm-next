import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import Script from 'next/script';
import { Providers } from './providers';
import RouteAnalytics from '../src/js/components/RouteAnalytics';
import { INITIAL_THEME_SCRIPT } from '../common/constants';
import '@sikhi-ui/core/styles.css';
import '../src/scss/style.scss';

export const metadata: Metadata = {
  title: 'SikhiToTheMax',
  description: 'SikhiToTheMax - Search Gurbani by First Letter',
  icons: {
    icon: '/favicon.ico',
    apple: '/assets/images/sundar-gutka-flat-icon.png',
  },
  manifest: '/manifest.json',
  openGraph: {
    type: 'website',
    url: 'https://www.sikhitothemax.org',
    title: 'SikhiToTheMax',
    description: 'SikhiToTheMax - Search Gurbani by First Letter',
    images: [
      {
        url: '/assets/images/sttm_banner.png',
        width: 1500,
        height: 1000,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@khalisfound',
    creator: '@khalisfound',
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

        {/* Fires a GA4 page_view on every client-side navigation. */}
        <Suspense fallback={null}>
          <RouteAnalytics />
        </Suspense>

        {/* Google Analytics (GA4) + Google Ads, loaded once via gtag.js. GA4 is
            configured only when GA_MEASUREMENT_ID is set (so local/dev doesn't
            record); events funnel through @/util/analytics. Pageviews are sent
            manually by RouteAnalytics, hence send_page_view: false. */}
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${process.env.GA_ADS_ID}`}
          strategy="afterInteractive"
        />
        <Script id="gtag-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${process.env.GA_ADS_ID}');
            ${process.env.GA_MEASUREMENT_ID
              ? `gtag('config', '${process.env.GA_MEASUREMENT_ID}', { send_page_view: false });`
              : ''}
          `}
        </Script>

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
