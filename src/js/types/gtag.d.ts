// Global gtag.js typings. The GA4 + Google Ads tags are loaded in app/layout.tsx
// and everything funnels through the wrapper in `@/util/analytics/track`.
export {};

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}
