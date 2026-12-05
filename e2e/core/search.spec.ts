// Finding Gurbani: each kind of search finds the right line, and opening a
// result opens the shabad at that line.

import { SHABAD, VERSE } from './banidb-fixtures';
import { expect, homeSearch, test } from './app';

const firstResult = (page: import('@playwright/test').Page) => page.locator('a.search-result__link').first();

// A search with one match opens that shabad straight away; with more, the line
// is among the results. Either way the reader gets to the line.
async function expectLineFound(page: import('@playwright/test').Page) {
  const listed = page.locator('a.search-result__link').filter({ hasText: VERSE.unicode }).first();
  await expect
    .poll(async () => (await listed.isVisible()) || new URL(page.url()).searchParams.get('highlight') === String(VERSE.id), {
      message: 'the line is listed, or its shabad is open at it',
      timeout: 15_000,
    })
    .toBe(true);
}

async function searchFromHome(page: import('@playwright/test').Page, query: string, type?: string) {
  await page.goto('/');
  const { box, type: typePicker } = homeSearch(page);
  if (type) await typePicker.selectOption({ label: type });
  await box.fill(query);
  await page.keyboard.press('Enter');
}

test('first letters of each word (Gurmukhi) find the line', async ({ page }) => {
  await searchFromHome(page, 'gmss');
  await expect(page).toHaveURL(/\/search\?/);
  await expect(firstResult(page)).toContainText(VERSE.unicode);
});

test('a full Gurmukhi word search finds the line', async ({ page }) => {
  // Typed in Gurbani Akhar letters, as the search box's keyboard sends them.
  await searchFromHome(page, 'myrY sMig sdw', 'Full Word (Gurmukhi)');
  await expectLineFound(page);
});

test('an English translation search finds the line', async ({ page }) => {
  await searchFromHome(page, 'always with me, near at hand', 'Full Word Translation (English)');
  await expectLineFound(page);
});

test('an Ang search opens that Ang', async ({ page }) => {
  await searchFromHome(page, String(SHABAD.ang), 'Ang');
  await expect(page).toHaveURL(new RegExp(`/ang\\?.*ang=${SHABAD.ang}`));
  await expect(page.getByRole('link', { name: `Ang: ${SHABAD.ang}` })).toBeVisible();
});

test('a result shows where the line is from, and opens the shabad there', async ({ page }) => {
  await searchFromHome(page, 'gmss');
  const result = firstResult(page);
  await expect(result).toContainText(`Ang ${SHABAD.ang}`);
  await expect(result).toContainText(SHABAD.writer);
  await expect(result).toContainText(VERSE.english);

  await result.click();
  await expect(page).toHaveURL(new RegExp(`/shabad\\?.*id=${SHABAD.id}`));
  await expect(page).toHaveURL(new RegExp(`highlight=${VERSE.id}`));
});

test('a search with no matches says so', async ({ page }) => {
  await searchFromHome(page, 'xqxqxqxqxq', 'Full Word Translation (English)');
  await expect(page.getByText(/couldn.t find results for your query/i)).toBeVisible();
  await expect(page.locator('a.search-result__link')).toHaveCount(0);
});

test('the Gurmukhi keyboard types into the search', async ({ page }) => {
  await page.goto('/');
  const { box } = homeSearch(page);
  await page.getByRole('button', { name: 'Show keyboard' }).first().click();
  // ਗ ਮ ਸ ਸ: the first letters of the line.
  for (const key of ['ਗ', 'ਮ', 'ਸ', 'ਸ']) {
    await page.getByRole('button', { name: key, exact: true }).first().click();
  }
  await expect(box).toHaveValue(/gmss|ਗਮਸਸ/);
  await page.getByRole('tabpanel', { name: 'Search Gurbani' }).getByRole('button', { name: 'Search', exact: true }).click();
  await expect(firstResult(page)).toContainText(VERSE.unicode);
});
