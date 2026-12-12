// Getting around: the home page's shortcuts, unknown addresses, and the site on
// a phone.

import { SHABAD, VERSE } from './banidb-fixtures';
import { expect, expectNoSidewaysScroll, highlightedLine, test } from './app';

const SHORTCUTS: Array<[name: string, path: RegExp]> = [
  ['Hukamnama', /\/hukamnama/],
  ['Sundar Gutka', /\/sundar-gutka/],
  ['Rehat Maryada', /\/rehat-maryadha/],
  ['Bani Index', /\/(bani-)?index/],
  ['Sangat Sync', /\/sync/],
  ['Bani Controller', /\/control/],
];

for (const [name, path] of SHORTCUTS) {
  test(`the home page's ${name} shortcut opens it`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page).toHaveURL(path);
  });
}

test('an unknown address goes back to the home page', async ({ page }) => {
  await page.goto('/this-page-does-not-exist');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('tabpanel', { name: 'Search Gurbani' })).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('the home page fits the screen, and the menu opens', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('tabpanel', { name: 'Search Gurbani' })).toBeVisible();
    await expectNoSidewaysScroll(page);
    // The phone menu button has no accessible name yet; fall back to its class.
    const menu = page.getByRole('button', { name: 'Menu' }).or(page.locator('.header-menu-btn-mobile'));
    await menu.first().click();
    await expect(page.getByRole('link', { name: 'Home' }).first()).toBeVisible();
  });

  test('a shabad fits the screen', async ({ page }) => {
    await page.goto(`/shabad?id=${SHABAD.id}&highlight=${VERSE.id}`);
    await expect(highlightedLine(page)).toHaveText(VERSE.gurmukhi);
    await expectNoSidewaysScroll(page);
  });
});
