import { defineConfig } from '@playwright/test'
import { DEMO, distOf, EDITOR, PANEL, PILOT } from './tests/e2e/targets.ts'

/** Run `pnpm exec playwright install firefox webkit` once, then for example `BROWSER=webkit pnpm test:e2e`. */
const other = process.env.BROWSER as 'firefox' | 'webkit' | undefined

export default defineConfig({
  testDir: 'tests/e2e',
  // Files run in parallel. A file that pairs with Claude keeps its tests in order, because they
  // share a bridge port. The others can use mode 'parallel' with the servers in servers.ts.
  workers: 4,
  forbidOnly: !!process.env.CI,
  use: {
    ...(other ? { browserName: other } : { channel: 'chrome' }),
    trace: 'retain-on-failure',
  },
  // Own ports and build folders, so a demo or Claude session in use is left alone.
  // Run `pnpm build` first.
  webServer: [DEMO, PILOT, PANEL, EDITOR].map(({ app, bridgePort, onUrl }) => {
    const run = `pnpm --filter ${app} exec`
    const dist = distOf(bridgePort)
    return {
      command: `${run} vite build --outDir ${dist} && ${run} node server/test-server.ts`,
      url: onUrl,
      env: {
        VITE_PLAYGROUND: '1',
        VITE_BRIDGE_PORT: String(bridgePort),
        DIST: dist,
        PORT: new URL(onUrl).port,
      },
    }
  }),
})
