import { defineConfig } from '@playwright/test'

const PORT = 5193

// The built site under the same sub path as on GitHub Pages. Run `pnpm build` first.
export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  outputDir: '../../test-results/site',
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: `http://localhost:${PORT}/ui-state-playground/`,
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `pnpm --filter site exec vitepress preview --port ${PORT}`,
    url: `http://localhost:${PORT}/ui-state-playground/`,
  },
})
