import { defineConfig } from '@playwright/test';

const PUERTO = 2580;

export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    viewport: { width: 390, height: 844 },
    trace: 'off',
  },
  webServer: {
    command: `PORT=${PUERTO} npx tsx packages/server/src/index.ts`,
    cwd: '..',
    url: `http://localhost:${PUERTO}/salud`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
