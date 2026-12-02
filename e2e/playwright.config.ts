import { defineConfig } from '@playwright/test';

const LISTEN_PORT = 2580;

export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${LISTEN_PORT}`,
    viewport: { width: 390, height: 844 },
    trace: 'off',
  },
  webServer: {
    command: `PORT=${LISTEN_PORT} npx tsx packages/server/src/index.ts`,
    cwd: '..',
    url: `http://localhost:${LISTEN_PORT}/health`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
