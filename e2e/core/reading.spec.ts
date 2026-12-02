// Reading a shabad and an Ang: the text, where it comes from, and moving to
// the shabads and Angs around it.

import { ANGS, SHABAD, VERSE } from './banidb-fixtures';
import { pageSettled, expect, gurbaniLines, highlightedLine, test } from './app';

const SHABAD_URL = `/shabad?id=${SHABAD.id}&highlight=${VERSE.id}`;

test('a shabad shows every line with its transliteration and translation', async ({ page }) => {
  await page.goto(SHABAD_URL);
  await expect(highlightedLine(page)).toHaveText(VERSE.gurmukhi);
  await expect(gurbaniLines(page)).toHaveCount(SHABAD.lines.length);
  await expect(page.getByText(VERSE.transliteration, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(VERSE.english, { exact: true }).first()).toBeVisible();
});

test('a shabad says where it is from', async ({ page }) => {
  await page.goto(SHABAD_URL);
  await expect(page.getByRole('link', { name: 'Sri Guru Granth Sahib Ji' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: `Ang: ${SHABAD.ang}` })).toBeVisible();
  await expect(page.getByText(SHABAD.writer).first()).toBeVisible();
});

test("the shabad's Ang link opens that Ang", async ({ page }) => {
  await page.goto(SHABAD_URL);
  await page.getByRole('link', { name: `Ang: ${SHABAD.ang}` }).click();
  await expect(page).toHaveURL(new RegExp(`/ang\\?.*ang=${SHABAD.ang}`));
  await expect(gurbaniLines(page).first()).toHaveText(ANGS[394].firstLineGurmukhi);
  await expect(page.getByText(VERSE.english, { exact: true }).first()).toBeVisible();
});

test('Next and Previous move to the shabads around it', async ({ page }) => {
  await page.goto(SHABAD_URL);
  await expect(highlightedLine(page)).toHaveText(VERSE.gurmukhi);
  await pageSettled(page);

  await page.getByRole('button', { name: 'Next Shabad' }).click();
  await expect(page).toHaveURL(new RegExp(`id=${SHABAD.next.id}\\b`));
  await expect(gurbaniLines(page).first()).toHaveText(SHABAD.next.firstLineGurmukhi);
  await pageSettled(page);

  await page.getByRole('button', { name: 'Previous Shabad' }).click();
  await expect(page).toHaveURL(new RegExp(`id=${SHABAD.id}\\b`));
  await expect(gurbaniLines(page)).toHaveCount(SHABAD.lines.length);
  await pageSettled(page);
  await page.getByRole('button', { name: 'Previous Shabad' }).click();
  await expect(page).toHaveURL(new RegExp(`id=${SHABAD.previous.id}\\b`));
  await expect(gurbaniLines(page).first()).toHaveText(SHABAD.previous.firstLineGurmukhi);
});

test('a related shabad opens in a new tab', async ({ page }) => {
  await page.goto(SHABAD_URL);
  const related = page.getByRole('link').filter({ hasText: /In Sri Guru Granth Sahib Ji on Ang \d+/ }).first();
  await expect(related).toBeVisible();
  const id = new URL((await related.getAttribute('href'))!, page.url()).searchParams.get('id');
  const [tab] = await Promise.all([page.waitForEvent('popup'), related.click()]);
  await expect(tab).toHaveURL(new RegExp(`/shabad\\?.*id=${id}\\b`));
  await expect(gurbaniLines(tab).first()).toBeVisible();
});

test('an Ang shows its lines, and Next and Previous move between Angs', async ({ page }) => {
  await page.goto(`/ang?ang=${SHABAD.ang}&source=G`);
  await expect(gurbaniLines(page).first()).toHaveText(ANGS[394].firstLineGurmukhi);

  await page.getByRole('button', { name: 'Next Ang' }).click();
  await expect(page).toHaveURL(/ang=395\b/);
  await expect(gurbaniLines(page).first()).toHaveText(ANGS[395].firstLineGurmukhi);
  await pageSettled(page);

  await page.getByRole('button', { name: 'Previous Ang' }).click();
  await expect(page).toHaveURL(/ang=394\b/);
  await expect(gurbaniLines(page).first()).toHaveText(ANGS[394].firstLineGurmukhi);
  await pageSettled(page);
  await page.getByRole('button', { name: 'Previous Ang' }).click();
  await expect(page).toHaveURL(/ang=393\b/);
  await expect(gurbaniLines(page).first()).toHaveText(ANGS[393].firstLineGurmukhi);
});
