import { defineConfig, devices } from '@playwright/test';

// Headless WebGL2 via SwiftShader; never combine with --disable-gpu.
const launchOptions = { args: ['--enable-unsafe-swiftshader'] };
const PORT = 4174;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: process.env.CI ? 90_000 : 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${PORT}`, launchOptions },
  webServer: {
    command: 'npm run preview -- --strictPort',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 }, launchOptions } },
    {
      name: 'phone',
      use: { ...devices['Desktop Chrome'], viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, launchOptions },
    },
  ],
});
