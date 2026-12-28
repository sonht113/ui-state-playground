import { defineConfig } from '@playwright/test'
import { DEMO, EDITOR, PANEL, PILOT } from './tests/e2e/targets.ts'

// Gives every server entry the same type.
const env = (values: Record<string, string>) => values

const serve = (app: string) => `pnpm --filter ${app} exec node server/test-server.ts`
const portOf = (url: string) => new URL(url).port

// Own ports and build folders, so a demo or Claude session in use is left alone.
// Run `pnpm build` first.
const withPlayground = [DEMO, PILOT, PANEL, EDITOR].map(({ app, bridgePort, onUrl }) => {
  const dist = `dist-e2e/${bridgePort}`
  return {
    command: `pnpm --filter ${app} exec vite build --outDir ${dist} && ${serve(app)}`,
    url: onUrl,
    env: env({
      VITE_PLAYGROUND: '1',
      VITE_BRIDGE_PORT: String(bridgePort),
      DIST: dist,
      PORT: portOf(onUrl),
    }),
  }
})
const withoutPlayground = [DEMO, PILOT].map(({ app, offUrl }) => ({
  command: serve(app),
  url: offUrl,
  env: env({ DIST: 'dist', PORT: portOf(offUrl) }),
}))

export default defineConfig({
  testDir: 'tests/e2e',
  // Files run in parallel. Tests inside a file share their ports and stay in order.
  workers: 2,
  forbidOnly: !!process.env.CI,
  use: { channel: 'chrome', trace: 'retain-on-failure' },
  webServer: [...withPlayground, ...withoutPlayground],
})
