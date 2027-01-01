import { join } from 'node:path'
import { defineConfig } from '@playwright/test'
import { OUTSIDE } from './outside.ts'

/** Own ports, so a demo or Claude session in use is left alone. */
export const DEV_URL = 'http://localhost:5192'
export const BRIDGE_PORT = 4334

// Run by `pnpm test:example`, which installs the example first.
export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results/example',
  forbidOnly: !!process.env.CI,
  use: { channel: 'chrome', trace: 'retain-on-failure' },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --port 5192 --strictPort',
    cwd: join(OUTSIDE, 'example'),
    url: DEV_URL,
    env: { VITE_PLAYGROUND: '1', VITE_BRIDGE_PORT: String(BRIDGE_PORT) },
  },
})
