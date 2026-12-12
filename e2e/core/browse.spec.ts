// Reading without searching: the Hukamnama, Sundar Gutka, the indexes and the
// Rehat Maryada each open and lead on to Gurbani.

import { JAPJI } from './banidb-fixtures';
import { expect, gurbaniLines, test } from './app';

test("the Hukamnama shows today's shabad, and the day before's", async ({ page }) => {
  await page.goto('/hukamnama');
  await expect(page.getByRole('heading', { name: 'Daily Hukamnama' })).toBeVisible();
  const date = page.getByRole('button', { name: 'Select hukamnama date' });
  await expect(page.getByRole('link', { name: /^Ang: \d+$/ })).toBeVisible();
  await expect(gurbaniLines(page).first()).toBeVisible();
  const today = (await date.textContent())!.trim();

  await page.getByRole('button', { name: "Previous day's hukamnama" }).click();
  await expect(date).not.toHaveText(today);
  await expect(gurbaniLines(page).first()).toBeVisible();
});

test('Sundar Gutka lists the banis, and opens Japji Sahib', async ({ page }) => {
  await page.goto('/sundar-gutka');
  const japji = page.getByRole('link', { name: JAPJI.name, exact: true });
  await expect(japji).toBeVisible();
  await japji.click();
  await expect(page).toHaveURL(new RegExp(`/sundar-gutka/${JAPJI.slug}$`));
  await expect(page.getByText(JAPJI.firstLineEnglish, { exact: true }).first()).toBeVisible();
});

test('the Sundar Gutka search narrows the list', async ({ page }) => {
  await page.goto('/sundar-gutka');
  const banis = page.locator('a[href^="/sundar-gutka/"]');
  await expect(page.getByRole('link', { name: JAPJI.name, exact: true })).toBeVisible();
  const all = await banis.count();

  await page.getByRole('textbox', { name: 'Search banis...' }).fill('japujee');
  await expect(page.getByRole('link', { name: JAPJI.name, exact: true })).toBeVisible();
  await expect.poll(() => banis.count()).toBeLessThan(all);
});

test('the Bani Index lists every index', async ({ page }) => {
  await page.goto('/bani-index');
  for (const path of [
    'sri-guru-granth-sahib',
    'sri-dasam-granth-sahib',
    'bhai-gurdas-vaaran',
    'bhai-nand-lal-vaaran',
    'amrit-keertan',
  ]) {
    await expect(page.locator(`a[href="/index/${path}"]`)).toBeVisible();
  }
});

test("the Sri Guru Granth Sahib index opens a section's Ang", async ({ page }) => {
  await page.goto('/index/sri-guru-granth-sahib');
  await page.getByRole('link', { name: 'Japji Sahib', exact: true }).click();
  await expect(page).toHaveURL(/\/ang\?.*ang=1\b/);
  await expect(gurbaniLines(page).first()).toHaveText(JAPJI.firstLineGurmukhi);
});

test('the Amrit Keertan index opens a heading and its shabads', async ({ page }) => {
  await page.goto('/index/amrit-keertan');
  const heading = page.getByRole('button', { name: 'ਅਕਾਲ ਪੁਰਖ', exact: true });
  await heading.click();
  const shabad = page.locator('a[href^="/amrit-keertan/shabads/"]').first();
  await expect(shabad).toBeVisible();
  await shabad.click();
  await expect(page).toHaveURL(/\/amrit-keertan\/shabads\/\d+/);
  await expect(gurbaniLines(page).first()).toBeVisible();
});

test('the Rehat Maryada opens a chapter', async ({ page }) => {
  await page.goto('/rehat-maryadha');
  await expect(page.getByRole('heading', { name: 'Sikh Rehat Maryadha', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Sikh Defined' }).click();
  await expect(page.getByRole('region', { name: 'Sikh Defined' })).toContainText('One Immortal Being');
});
