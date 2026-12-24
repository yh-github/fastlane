import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: 'list',
  // Ceilings for a busy machine, not waiting times: every wait ends as soon as its condition holds.
  // Do not add shorter timeouts to single assertions, they only make a slow machine look like a bug.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    // Windows open in place, so tests see the final state and not a moment of an animation.
    contextOptions: { reducedMotion: 'reduce' },
    baseURL: 'http://localhost:5178',
    headless: true,
    trace: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev -- --port 5178',
    url: 'http://localhost:5178',
    reuseExistingServer: false,
    timeout: 120 * 1000,
  },
});
