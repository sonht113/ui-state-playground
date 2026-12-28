import { DEFAULT_BRIDGE_PORT, type Preset } from '@team/playground-contracts'
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { createBridge } from './bridge/bridge.ts'
import { type MockState, startMock } from './browser/mock.ts'
import { Panel } from './react/Panel.tsx'

export type Row = { id: number; name: string }

export type PlaygroundConfig<T extends Row = Row> = {
  /** Requests under this path are mocked or blocked, for example `/api/`. */
  apiPrefix: `/${string}/`
  endpoint: {
    alias: 'users.list'
    path: `/${string}`
    presets: Record<Preset, T[]>
    /** Builds the response body when the API does not return a plain array. */
    respond?(rows: T[], url: URL): unknown
  }
  /** Drops cached data and reloads it. Rejects when the app did not get a response. */
  refresh: () => Promise<void>
  bridgePort?: number
}

/**
 * Call before importing anything that sends API requests. Rejects when the mock
 * cannot start, in which case the app must not be mounted.
 */
export async function startPlayground<T extends Row>(config: PlaygroundConfig<T>): Promise<void> {
  const bridgePort = config.bridgePort ?? DEFAULT_BRIDGE_PORT
  const mock: MockState = { preset: 'normal', served: 0 }
  await startMock(config, mock)

  const container = document.createElement('div')
  document.body.append(container)
  const bridge = createBridge(config, mock, bridgePort)
  createRoot(container).render(
    createElement(Panel, { bridge, bridgePort, presets: config.endpoint.presets }),
  )
}
