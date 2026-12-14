// Reading settings: each one changes what the reader sees, and stays changed
// after the page is reloaded.

import { SHABAD, VERSE } from './banidb-fixtures';
import { expect, highlightedLine, openToolbarPopup, test } from './app';
import type { Locator, Page } from '@playwright/test';

const SHABAD_URL = `/shabad?id=${SHABAD.id}&highlight=${VERSE.id}`;

async function openShabad(page: Page) {
  await page.goto(SHABAD_URL);
  await expect(highlightedLine(page)).toHaveText(VERSE.gurmukhi);
}

// The Display popup's switches have no name of their own: each sits next to
// its label text. Readers click the visible toggle, not the hidden input.
const toggleNextTo = (popup: Locator, label: string) =>
  popup.getByText(label, { exact: true }).locator('xpath=following::label[contains(@class,"sui-toggle")][1]');

// Checkboxes are hidden inputs inside a visible label.
const checkboxLabel = (popup: Locator, name: string) =>
  popup.getByRole('checkbox', { name }).locator('xpath=ancestor::label[1]');

// The size of the line's Gurmukhi text.
const fontSize = (line: Locator) =>
  line.locator('.sui-gurlipi').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

test('Larivaar joins the words of each line, and stays on after a reload', async ({ page }) => {
  await openShabad(page);
  const display = await openToolbarPopup(page, 'Display');
  await toggleNextTo(display, 'Larivaar').click();
  await expect(highlightedLine(page)).toHaveText(VERSE.larivaarGurmukhi);

  await page.reload();
  await expect(highlightedLine(page)).toHaveText(VERSE.larivaarGurmukhi);
});

test('the Unicode font shows the Gurmukhi as Unicode text', async ({ page }) => {
  await openShabad(page);
  const display = await openToolbarPopup(page, 'Display');
  await display.getByRole('combobox', { name: 'Font Style' }).selectOption({ label: 'Unicode' });
  await expect(highlightedLine(page)).toHaveText(VERSE.unicode);

  await page.reload();
  await expect(highlightedLine(page)).toHaveText(VERSE.unicode);
});

test('Gurbani text size grows and shrinks', async ({ page }) => {
  await openShabad(page);
  const before = await fontSize(highlightedLine(page));
  const display = await openToolbarPopup(page, 'Display');

  await display.getByRole('button', { name: 'Increase Gurbani Text Size' }).click();
  await expect.poll(() => fontSize(highlightedLine(page))).toBeGreaterThan(before);

  await display.getByRole('button', { name: 'Decrease Gurbani Text Size' }).click();
  await display.getByRole('button', { name: 'Decrease Gurbani Text Size' }).click();
  await expect.poll(() => fontSize(highlightedLine(page))).toBeLessThan(before);
});

test('transliterations can be turned off, and others turned on', async ({ page }) => {
  await openShabad(page);
  await expect(page.getByText(VERSE.transliteration, { exact: true }).first()).toBeVisible();
  const meanings = await openToolbarPopup(page, 'Meanings');

  await checkboxLabel(meanings, 'English').click();
  await expect(meanings.getByRole('checkbox', { name: 'English' })).not.toBeChecked();
  await expect(page.getByText(VERSE.transliteration, { exact: true })).toHaveCount(0);

  await checkboxLabel(meanings, 'Hindi').click();
  await expect(page.getByText(VERSE.hindiTransliteration, { exact: true }).first()).toBeVisible();

  await page.reload();
  await expect(page.getByText(VERSE.hindiTransliteration, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(VERSE.transliteration, { exact: true })).toHaveCount(0);
});

test('English translations can be swapped for another translator', async ({ page }) => {
  await openShabad(page);
  await expect(page.getByText(VERSE.english, { exact: true }).first()).toBeVisible();
  const meanings = await openToolbarPopup(page, 'Meanings');

  await meanings.getByRole('button', { name: /Dr\. Manmohan Singh/ }).click();
  await expect(page.getByText(VERSE.englishManmohanSingh, { exact: true }).first()).toBeVisible();

  await meanings.getByRole('button', { name: 'Remove BaniDB (EN)' }).click();
  await expect(page.getByText(VERSE.english, { exact: true })).toHaveCount(0);
  await expect(page.getByText(VERSE.englishManmohanSingh, { exact: true }).first()).toBeVisible();
});

test('a Punjabi translation can be added', async ({ page }) => {
  await openShabad(page);
  const meanings = await openToolbarPopup(page, 'Meanings');
  await meanings.getByRole('tab', { name: 'Punjabi' }).click();
  await meanings.getByRole('button', { name: /Fareedkot Teeka/ }).click();
  const teeka = page
    .getByText(VERSE.punjabiFareedkot, { exact: true })
    .or(page.getByText(VERSE.punjabiFareedkotGurmukhi, { exact: true }));
  await expect(teeka.first()).toBeVisible();
});

test('dark mode darkens the page, and stays on after a reload', async ({ page }) => {
  await page.goto('/');
  const background = () =>
    page.evaluate(() => {
      const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g)!.map(Number);
      return (r + g + b) / 3;
    });
  expect(await background()).toBeGreaterThan(128);

  await page.getByRole('button', { name: 'Switch to Khalis Blue Dark' }).click();
  await expect.poll(background).toBeLessThan(64);

  await page.reload();
  await expect.poll(background).toBeLessThan(64);
});
