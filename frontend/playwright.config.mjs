import { defineConfig, devices } from '@playwright/test';

const WEB = 'http://localhost:3100';

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/preparar.js',
  globalTeardown: './e2e/limpiar.js',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB,
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // La web se compila antes, con "npm run build:e2e".
  webServer: {
    command: 'npx next start -p 3100',
    url: `${WEB}/login`,
    timeout: 30_000,
    reuseExistingServer: false,
    env: { NEXT_DIST_DIR: '.next-e2e' },
  },
});
