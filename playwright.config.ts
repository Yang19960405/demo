import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e', testMatch: ['h5-preview.spec.ts', 'auth-ui.spec.ts', 'access-ui.spec.ts', 'components-ui.spec.ts', 'web-redesign.spec.ts'], workers: 1,
  use: {
    baseURL: process.env.H5_PREVIEW_URL || 'http://127.0.0.1:5173',
    browserName: 'chromium',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : {},
  },
  reporter: [['list']],
});
