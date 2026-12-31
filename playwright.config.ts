import { defineConfig } from '@playwright/test';
const baseURL = process.env.BASE_URL || 'http://localhost:3105';
export default defineConfig({
  testDir: './tests/browser',
  retries: 0,
  workers: 2,
  timeout: 60000,
  expect: { timeout: 8500 },
  reporter: 'list',
  outputDir: 'test-results',
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium', channel: process.env.SYSTEM_CHROME ? 'chrome' : undefined },
    },
    { name: 'webkit', use: { browserName: 'webkit' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: 'npm run dev -- --hostname localhost --port 3105',
        url: baseURL,
        reuseExistingServer: false,
        timeout: 120000,
      },
});
