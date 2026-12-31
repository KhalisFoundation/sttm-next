import { defineConfig, devices } from '@playwright/test';

// Browser tests against the running app. By default they start `next dev`
// from the repo root on port 3000, or reuse a server already running there.
// Set E2E_BASE_URL to test another deployment instead (nothing is started).
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // The app reads live data from BaniDB, so allow one retry for a network blip.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        // Copy and Share write to the clipboard; the tests read it back.
        permissions: ['clipboard-read', 'clipboard-write'],
      },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run dev -- -p 3000',
        cwd: '..',
        url: baseURL,
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
