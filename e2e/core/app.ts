// Shared pieces of the core tests: a `test` whose pages don't load analytics
// or the support widget, and small helpers for what a reader does.

import { test as base, expect, type Page } from '@playwright/test';

// Test runs must not send analytics or ads events, and the support widget can
// cover buttons the tests click.
const THIRD_PARTY =
  /googletagmanager\.com|google-analytics\.com|doubleclick\.net|google\.com\/(ccm|rmkt|pagead)|google\.co\.in\/pagead|freshworks\.com/;

// Data requests (fetch and XHR: BaniDB, the app's own) still in flight, per page.
const pendingData = new WeakMap<Page, number>();
type Request = { resourceType(): string };
const isData = (request: Request) => ['fetch', 'xhr'].includes(request.resourceType());

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route(THIRD_PARTY, (route) => route.abort());
    pendingData.set(page, 0);
    const change = (by: number) => (request: Request) => {
      if (isData(request)) pendingData.set(page, pendingData.get(page)! + by);
    };
    page.on('request', change(1));
    page.on('requestfinished', change(-1));
    page.on('requestfailed', change(-1));
    await use(page);
  },
});

export { expect };

/** The line the page opens at. sikhi-ui marks it with this class only. */
export const highlightedLine = (page: Page) => page.locator('.sui-gurbani-active-verse').first();

/** The Gurmukhi of every line on the page, in order (not its transliteration
 *  or translations). */
export const gurbaniLines = (page: Page) => page.locator('.sui-shabad-content .sui-gurmukhi');

/** Waits until the page has finished loading its data, as a reader would
 *  before clicking on. (Shabad Next/Previous load their targets separately
 *  from the text, after it; the router loads the next page after the URL
 *  changes.) */
export async function pageSettled(page: Page) {
  await expect.poll(() => pendingData.get(page), { message: 'data requests still loading' }).toBe(0);
}

export const clipboardText = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

/** The home page's search box and its search-type picker. */
export const homeSearch = (page: Page) => ({
  box: page.getByRole('tabpanel', { name: 'Search Gurbani' }).getByRole('textbox'),
  type: page.getByRole('tabpanel', { name: 'Search Gurbani' }).getByRole('combobox'),
});

/** Opens a settings popup from the reading toolbar ("Meanings", "Display"). */
export async function openToolbarPopup(page: Page, name: 'Meanings' | 'Display') {
  await page.getByRole('button', { name, exact: true }).first().click();
  const popup = page.getByRole('tooltip').filter({ has: page.getByRole('button', { name: 'Close tooltip' }) });
  await expect(popup).toBeVisible();
  return popup;
}

/** The page is no wider than the screen: nothing scrolls sideways. */
export async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'page width beyond the screen, in px').toBeLessThanOrEqual(1);
}
