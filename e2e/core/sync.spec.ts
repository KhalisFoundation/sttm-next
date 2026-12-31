// Sangat Sync and Bani Controller: the 6-letter code from the desktop app.
// These stop short of connecting to a real session.

import { expect, test } from './app';

const PAGES = [
  { path: '/sync', heading: 'Sangat Sync - Follow Along', submit: 'Connect' },
  { path: '/control', heading: 'Bani Controller - Take control', submit: 'Next' },
];

const digit = (page: import('@playwright/test').Page, n: number) =>
  page.getByRole('textbox', { name: `Digit ${n} of 6` });

for (const { path, heading, submit } of PAGES) {
  test(`${heading.split(' - ')[0]} takes letters only, and waits for all 6`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    const button = page.getByRole('button', { name: submit, exact: true });
    await expect(button).toBeDisabled();

    await digit(page, 1).click();
    await page.keyboard.type('1');
    await expect(page.getByText('The code has letters only, no numbers.')).toBeVisible();
    await expect(button).toBeDisabled();

    await digit(page, 1).fill('');
    await digit(page, 1).click();
    await page.keyboard.type('ABCDE');
    await expect(button).toBeDisabled();
    await page.keyboard.type('F');
    await expect(button).toBeEnabled();
  });
}
