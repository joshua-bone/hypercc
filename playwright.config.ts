import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4387/hypercc/',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    reducedMotion: 'reduce',
  },
  projects: (process.env.ALL_BROWSERS ? ['chromium', 'webkit', 'firefox'] as const : ['chromium'] as const)
    .map(browserName => ({ name: browserName, use: { browserName } })),
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4387 --base /hypercc/ --strictPort',
    url: 'http://127.0.0.1:4387/hypercc/',
  },
})
