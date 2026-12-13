import { defineConfig, devices } from '@playwright/test'

// Runs against the Docker stack, started with the rate limits off (one test machine sends
// far more tickets than any customer would):
//   APP_RATE_LIMIT_ENABLED=false docker compose --profile app up -d --build --wait
// The rate limits themselves are covered by the API's integration tests.
//
// The URLs can point elsewhere, e.g. a staging server.
export const CUSTOMER_URL = process.env.CUSTOMER_URL ?? 'http://localhost:8081'
export const ADMIN_URL = process.env.ADMIN_URL ?? 'http://localhost:8082'
export const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://localhost:8025'

export default defineConfig({
  testDir: './tests',
  // Removes whatever an earlier, interrupted run left, then everything this run made
  globalSetup: './cleanup.ts',
  globalTeardown: './cleanup.ts',
  // One at a time: some tests watch counts and lists that others would change
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // A customer and a support agent on a laptop, an Android phone and an iPhone.
  // WebKit (iPhone) needs Ubuntu or macOS; elsewhere run: npx playwright test --project desktop --project android
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'android', use: { ...devices['Pixel 7'] } },
    { name: 'iphone', use: { ...devices['iPhone 13'] } },
  ],
})
