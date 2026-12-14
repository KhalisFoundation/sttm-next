// Multi View: shabads added from search results show together on one page.

import { SEARCH_QUERY, SHABAD } from './banidb-fixtures';
import { expect, gurbaniLines, homeSearch, test } from './app';

test('two shabads added from search show together in Multi View', async ({ page }) => {
  await page.goto('/');
  await homeSearch(page).box.fill(SEARCH_QUERY);
  await page.keyboard.press('Enter');
  const add = page.getByRole('button', { name: 'Add to multiview' });
  await expect(add.first()).toBeVisible();
  // Adding one opens the Multi View panel over the results; close it to add
  // the next.
  await add.nth(0).click();
  const display = page.getByRole('button', { name: 'Display', exact: true });
  await expect(display).toBeEnabled();
  await page.locator('.multiple-shabads-display__close').click();
  await add.nth(0).click();
  await expect(page.locator('.multiple-shabads-display').getByText('Shabad', { exact: true })).toHaveCount(2);

  await expect(display).toBeEnabled();
  await display.click();
  // Multi View is a shabad page with every added shabad's id.
  await expect(page).toHaveURL(new RegExp(`/shabad\\?.*id=${SHABAD.id}(,|%2C)\\d+`));
  await expect.poll(() => gurbaniLines(page).count()).toBeGreaterThan(SHABAD.lines.length);
});
