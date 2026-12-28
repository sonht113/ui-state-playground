import { defineConfig } from '@playwright/test'
import { BRIDGE_PORT, OFF_URL, ON_URL } from './tests/e2e/ports.ts'

// Own ports, so a demo or Claude session in use is left alone. Run `pnpm build` first.
const serve = 'pnpm --filter demo-react exec node server/test-server.ts'

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  forbidOnly: !!process.env.CI,
  use: { baseURL: ON_URL, channel: 'chrome', trace: 'retain-on-failure' },
  webServer: [
    {
      command: `pnpm --filter demo-react build:test && ${serve}`,
      url: ON_URL,
      env: { VITE_BRIDGE_PORT: String(BRIDGE_PORT), DIST: 'dist-test', PORT: new URL(ON_URL).port },
    },
    { command: serve, url: OFF_URL, env: { DIST: 'dist', PORT: new URL(OFF_URL).port } },
  ],
})
