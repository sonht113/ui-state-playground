import { join } from 'node:path'
import { test as base } from '@playwright/test'
import { createApi as demoApi } from '../../apps/demo-react/server/api.ts'
import { createApi as pilotApi } from '../../apps/pilot/server/api.ts'
import { type FakeApi, serve } from '../support/serve.ts'
import { DEMO, distOf, PILOT, type Target } from './targets.ts'

type Servers = {
  /** Build with Playground. */
  onUrl: string
  /** Normal build, without Playground. */
  offUrl: string
}

async function start({ app, bridgePort }: Target, createApi: () => FakeApi) {
  const open = (dist: string) => serve({ ...createApi(), dist: join('apps', app, dist), port: 0 })
  const [on, off] = await Promise.all([open(distOf(bridgePort)), open('dist')])
  return { on, off }
}

/**
 * Gives each Playwright worker its own servers, so it has its own data and request counter
 * and tests in one file can run in parallel. Only for tests that do not pair with Claude:
 * the bridge port is fixed in the build, so those tests stay in order in their own file.
 */
export const test = base.extend<object, { demo: Servers; pilot: Servers }>({
  demo: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright needs the braces.
    async ({}, use) => {
      const { on, off } = await start(DEMO, demoApi)
      await use({ onUrl: on.url, offUrl: off.url })
      on.close()
      off.close()
    },
    { scope: 'worker' },
  ],
  pilot: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright needs the braces.
    async ({}, use) => {
      const { on, off } = await start(PILOT, pilotApi)
      await use({ onUrl: on.url, offUrl: off.url })
      on.close()
      off.close()
    },
    { scope: 'worker' },
  ],
})
