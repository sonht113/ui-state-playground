import { defineConfig } from '@playwright/test'
import { DEMO, PILOT } from './tests/e2e/targets.ts'

// Gives every server entry the same type.
const env = (values: Record<string, string>) => values

// Own ports, so a demo or Claude session in use is left alone. Run `pnpm build` first.
const servers = [DEMO, PILOT].flatMap(({ app, bridgePort, onUrl, offUrl }) => {
  const serve = `pnpm --filter ${app} exec node server/test-server.ts`
  return [
    {
      command: `pnpm --filter ${app} build:test && ${serve}`,
      url: onUrl,
      env: env({
        VITE_BRIDGE_PORT: String(bridgePort),
        DIST: 'dist-test',
        PORT: new URL(onUrl).port,
      }),
    },
    { command: serve, url: offUrl, env: env({ DIST: 'dist', PORT: new URL(offUrl).port }) },
  ]
})

export default defineConfig({
  testDir: 'tests/e2e',
  // Files run in parallel. Tests inside a file share one bridge port and stay in order.
  workers: 2,
  forbidOnly: !!process.env.CI,
  use: { channel: 'chrome', trace: 'retain-on-failure' },
  webServer: servers,
})
