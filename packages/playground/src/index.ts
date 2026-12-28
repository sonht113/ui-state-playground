import { DEFAULT_BRIDGE_PORT, type Preset } from '@team/playground-contracts'
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { createBridge } from './bridge/bridge.ts'
import { type MockState, startMock } from './browser/mock.ts'
import { Panel } from './react/Panel.tsx'

export type Row = { id: number; name: string }

export type PlaygroundConfig = {
  /** Requests under this path are mocked or blocked, for example `/api/`. */
  apiPrefix: `/${string}/`
  endpoint: {
    alias: 'users.list'
    path: `/${string}`
    presets: Record<Preset, Row[]>
  }
  /** Reloads the app's data and returns the number of rows it received. */
  refresh: () => Promise<number>
  bridgePort?: number
}

/**
 * Call before importing anything that sends API requests. Rejects when the mock
 * cannot start, in which case the app must not be mounted.
 */
export async function startPlayground(config: PlaygroundConfig): Promise<void> {
  const bridgePort = config.bridgePort ?? DEFAULT_BRIDGE_PORT
  const mock: MockState = { preset: 'normal' }
  await startMock(config, mock)

  const container = document.createElement('div')
  document.body.append(container)
  const bridge = createBridge(config, mock, bridgePort)
  createRoot(container).render(
    createElement(Panel, { bridge, bridgePort, presets: config.endpoint.presets }),
  )
}
