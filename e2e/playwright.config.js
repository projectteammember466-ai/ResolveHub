import { defineConfig } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'https://resolve-hub-pink.vercel.app';

export default defineConfig({
  testDir: './tests',
  timeout: 120000,
  expect: {
    timeout: 15000
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    headless: true,
    channel: process.env.PW_CHANNEL || undefined,
    ignoreHTTPSErrors: true,
    screenshot: 'only-on-failure',
    trace: 'off'
  }
});
