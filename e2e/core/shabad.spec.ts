// Core user journeys: finding a shabad, reading it, copying and sharing it.
//
// These tests are maintained by people, not AI agents (see AGENTS.md). They
// check what a reader gets: the text on screen, the text on the clipboard,
// the link. If one fails after a change, the change is what needs fixing.

import { expect, test, type Page } from '@playwright/test';

import { SEARCH_QUERY, SHABAD, VERSE } from './banidb-fixtures';

const SHABAD_URL = `/shabad?id=${SHABAD.id}&highlight=${VERSE.id}`;

// The line the page opens at. sikhi-ui marks it with this class only; it has
// no role or label to find it by.
const highlightedLine = (page: Page) => page.locator('.sui-gurbani-active-verse').first();

const clipboardText = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

test('search finds a shabad and opens it at the matching line', async ({ page }) => {
  await page.goto('/');
  // The home search box has no label, so it's found as the page's text box.
  await page.getByRole('textbox').first().fill(SEARCH_QUERY);
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(new RegExp(`/search\\?q=${SEARCH_QUERY}`));
  const firstResult = page.locator('a.search-result__link').first();
  await expect(firstResult).toContainText(VERSE.unicode);
  await expect(firstResult).toContainText(`Ang ${SHABAD.ang}`);

  await firstResult.click();

  await expect(page).toHaveURL(/\/shabad\?/);
  const url = new URL(page.url());
  expect(url.searchParams.get('id')).toBe(String(SHABAD.id));
  expect(url.searchParams.get('highlight')).toBe(String(VERSE.id));

  const line = highlightedLine(page);
  await expect(line).toHaveText(VERSE.gurmukhi);
  await expect(line).toBeInViewport();
  await expect(page.getByText(VERSE.english).first()).toBeVisible();
});

test('copying a selected line copies it in Unicode, with the spaces between words', async ({ page }) => {
  await page.goto(SHABAD_URL);
  const line = highlightedLine(page);
  await expect(line).toHaveText(VERSE.gurmukhi);

  // Select the whole line the way a reader does, then copy it.
  await line.click({ clickCount: 3 });
  await page.keyboard.press('ControlOrMeta+C');

  await expect.poll(() => clipboardText(page)).toBe(VERSE.unicode);
});

test('the Copy button copies every line of the shabad, in order', async ({ page }) => {
  await page.goto(SHABAD_URL);
  await expect(highlightedLine(page)).toHaveText(VERSE.gurmukhi);

  await page.getByRole('button', { name: 'Copy', exact: true }).first().click();

  await expect.poll(() => clipboardText(page)).toContain(VERSE.unicode);
  const copied = await clipboardText(page);
  let from = 0;
  for (const shabadLine of SHABAD.lines) {
    const at = copied.indexOf(shabadLine, from);
    expect(at, `"${shabadLine}" is copied, after the line before it`).toBeGreaterThanOrEqual(0);
    from = at + shabadLine.length;
  }
  expect(copied).toContain(VERSE.english);
});

test('Share copies the short link to the shabad at its line', async ({ page }) => {
  // Desktop Chrome on Linux has no share sheet; without one the app copies
  // the link instead. Make sure that's the path taken on every platform.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  });
  await page.goto(SHABAD_URL);
  await expect(highlightedLine(page)).toHaveText(VERSE.gurmukhi);

  await page.getByRole('button', { name: 'Share', exact: true }).first().click();

  await expect.poll(() => clipboardText(page)).toBe(`https://sttm.co/s/${SHABAD.id}/${VERSE.id}`);
});
