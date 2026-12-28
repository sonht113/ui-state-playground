import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  workers: 1,
  use: { baseURL: 'http://localhost:5173', channel: 'chrome' },
  webServer: { command: 'pnpm start', url: 'http://localhost:5173', reuseExistingServer: false },
})
