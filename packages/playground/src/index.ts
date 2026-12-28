import { DEFAULT_BRIDGE_PORT } from '@team/playground-contracts'
import { createStore } from 'zustand/vanilla'
import { createBridge } from './bridge/bridge.ts'
import { startMock } from './browser/mock.ts'
import type { ApiEndpoint } from './engine/engine.ts'
import { mountPanel } from './react/mount.ts'
import { createSession } from './session.ts'

export type { ApiEndpoint } from './engine/engine.ts'

export type PlaygroundConfig = {
  api: {
    /** Defaults to the origin of the page. */
    origin?: string
    /** Requests under this path are mocked or blocked, for example `/api/`. */
    prefix: `/${string}/`
    /** Scenarios may only refer to these, by alias. */
    endpoints: Record<string, ApiEndpoint>
  }
  /** Scenario v1 objects, checked on start. The first one runs in a new tab. */
  scenarios: readonly unknown[]
  /** Drops cached data and reloads it. Called each time a scenario starts. */
  refresh: () => Promise<unknown>
  bridgePort?: number
}

export type Playground = {
  /**
   * Removes the panel, the connection and the mock. API requests reach the real server
   * from then on, so unmount the app first.
   */
  dispose(): Promise<void>
}

// Kept per tab, so a reload starts the scenario that was chosen here.
const SCENARIO_KEY = 'playground:scenario'

let running = false

/**
 * Call before importing anything that sends API requests. Rejects when the mock
 * cannot start, in which case the app must not be mounted.
 */
export async function startPlayground(config: PlaygroundConfig): Promise<Playground> {
  if (running) throw new Error('Playground đang chạy. Gọi dispose() trước khi chạy lại.')
  running = true
  try {
    const session = createSession(config, location.origin, sessionStorage.getItem(SCENARIO_KEY))
    session.store.subscribe(({ scenario }) => sessionStorage.setItem(SCENARIO_KEY, scenario.id))
    const blockedWorker = createStore<string | null>(() => null)
    const stopMock = await startMock({
      baseUrl: `${config.api.origin ?? location.origin}${config.api.prefix}`,
      handle: session.handle,
      onWorkerBlocked: (path) => blockedWorker.setState(path, true),
    })

    const bridgePort = config.bridgePort ?? DEFAULT_BRIDGE_PORT
    const bridge = createBridge(session, bridgePort)
    const unmount = mountPanel({ session, bridge, bridgePort, blockedWorker })

    return {
      async dispose() {
        bridge.disconnect()
        unmount()
        session.stop()
        await stopMock()
        running = false
      },
    }
  } catch (error) {
    running = false
    throw error
  }
}
