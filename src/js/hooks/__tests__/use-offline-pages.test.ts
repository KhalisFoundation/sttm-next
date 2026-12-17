import { loadedAssets } from '../use-offline-pages';

const ORIGIN = 'https://next.sikhitothemax.org';

describe('loadedAssets', () => {
  it("lists the page's own files and fonts for saving, and nothing else", () => {
    const entries = [
      `${ORIGIN}/_next/static/chunks/app/control/page-abc123.js`,
      `${ORIGIN}/_next/static/css/1234.css`,
      `${ORIGIN}/assets/fonts/GurbaniAkharHeavy.woff2`,
      `${ORIGIN}/favicon.ico`,
      'https://fonts.googleapis.com/css2?family=Baloo+Paaji+2',
      'https://fonts.gstatic.com/s/baloopaaji2/v1/a.woff2',
      // Never saved this way: live data, other sites, Next.js data requests.
      'https://api.banidb.com/v2/shabads/1',
      'https://api.sikhitothemax.org/sync/join/ABC-XYZ',
      'https://www.googletagmanager.com/gtag/js?id=G-1',
      `${ORIGIN}/control?_rsc=1x2y`,
    ].map((name) => ({ name }));
    expect(loadedAssets(entries, ORIGIN)).toEqual([
      `${ORIGIN}/_next/static/chunks/app/control/page-abc123.js`,
      `${ORIGIN}/_next/static/css/1234.css`,
      `${ORIGIN}/assets/fonts/GurbaniAkharHeavy.woff2`,
      `${ORIGIN}/favicon.ico`,
      'https://fonts.googleapis.com/css2?family=Baloo+Paaji+2',
      'https://fonts.gstatic.com/s/baloopaaji2/v1/a.woff2',
    ]);
  });
});
