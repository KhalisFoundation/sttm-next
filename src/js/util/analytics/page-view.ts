import { trackPageView } from './track';

// Back-compat shim: legacy manual pageviews now flow through the GA4 wrapper.
// Route-change pageviews are handled automatically by <RouteAnalytics/>.
export const pageView = (page: string) => trackPageView(page);
