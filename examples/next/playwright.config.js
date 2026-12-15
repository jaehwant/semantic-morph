// Browser check of this example: builds it, starts it, and presses through it.
// @playwright/test comes from the repository root (run `npm install` there first), so this file is only for people working on semantic-morph itself.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: 'next.spec.js',
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:5180' },
  webServer: { command: 'npm run build && npm run start -- -p 5180', url: 'http://localhost:5180', reuseExistingServer: !process.env.CI, timeout: 180000 },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
