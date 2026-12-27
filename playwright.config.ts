import { defineConfig } from '@playwright/test';

const PORT = 4173;

// Browser tests for layout, touch and saved characters. Vitest runs the unit tests.
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  workers: '75%',
  timeout: 20_000,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    actionTimeout: 5_000,
    // Set this where a browser is installed already, instead of `playwright install`.
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined },
  },
  webServer: {
    command: 'pnpm build && pnpm start',
    // An empty key, so the page is the same whatever the developer's shell has set.
    env: { PORT: String(PORT), OPENROUTER_API_KEY: '' },
    port: PORT,
    timeout: 120_000,
    reuseExistingServer: false,
  },
});
