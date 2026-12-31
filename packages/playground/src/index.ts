import { DEFAULT_BRIDGE_PORT, parseScenario, type Scenario } from '@ui-state-playground/contracts'
import { createStore } from 'zustand/vanilla'
import type { BacklogConfig } from './backlog.ts'
import { createBridge } from './bridge/bridge.ts'
import { watchEarlyRequests } from './browser/early.ts'
import { startMock } from './browser/mock.ts'
import type { ApiEndpoint } from './engine/engine.ts'
import type { PeopleConfig } from './fixtures/people.ts'
import { mountPanel } from './react/mount.ts'
import { createSession } from './session.ts'
import { createLibrary } from './storage/library.ts'

export type { ApiEndpoint } from './engine/engine.ts'
export type { BacklogConfig } from './backlog.ts'
export type { PeopleConfig, Person } from './fixtures/people.ts'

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
  /** Adds made-up people to the editor. Left out when no fixture holds people. */
  people?: PeopleConfig
  /** Names this build in bug reports, for example a commit. */
  build?: string
  /** Enables ticket creation in the share view. */
  backlog?: BacklogConfig
  bridgePort?: number
  /**
   * Where the app serves the mock worker, `/mockServiceWorker.js` by default. An app under a
   * sub path passes `${import.meta.env.BASE_URL}mockServiceWorker.js`.
   */
  workerUrl?: string
}

export type Playground = {
  /**
   * Removes the panel, the connection and the mock. API requests reach the real server
   * from then on, so unmount the app first.
   */
  dispose(): Promise<void>
}

// Kept per tab, so a reload starts the scenario that ran here, whatever other tabs do.
const SCENARIO_KEY = 'playground:scenario'
const RUNNING_KEY = 'playground:running'
const UNSAVED_KEY = 'playground:drafts'

/** Reads a list of scenarios. The app may have changed since, so they are checked again. */
function recall(key: string, { api, scenarios }: PlaygroundConfig) {
  let items: unknown
  try {
    items = JSON.parse(sessionStorage.getItem(key) ?? '[]')
  } catch {
    items = null
  }
  if (!Array.isArray(items)) return { found: [], lost: true }
  const presetIds = scenarios.map((preset) => (preset as Partial<Scenario> | null)?.id)
  const found = items.flatMap((input) => {
    const result = parseScenario(input, api.endpoints)
    return result.ok && !presetIds.includes(result.scenario.id) ? [result.scenario] : []
  })
  return { found, lost: found.length < items.length }
}

/** Replaces what is stored under the key. An older version must not come back later. */
function remember(key: string, items: readonly Scenario[]): boolean {
  try {
    if (items.length) sessionStorage.setItem(key, JSON.stringify(items))
    else sessionStorage.removeItem(key)
    return true
  } catch {
    sessionStorage.removeItem(key)
    return false
  }
}

function restore(config: PlaygroundConfig) {
  const { found: unsaved, lost } = recall(UNSAVED_KEY, config)
  const session = createSession(config, location.origin, {
    scenarioId: sessionStorage.getItem(SCENARIO_KEY),
    running: recall(RUNNING_KEY, config).found[0],
  })

  let running: Scenario | null = null
  const rememberRunning = () => {
    const { scenario } = session.store.getState()
    if (scenario === running) return
    running = scenario
    const isPreset = session.isPreset(scenario.id)
    if (isPreset) sessionStorage.setItem(SCENARIO_KEY, scenario.id)
    if (!remember(RUNNING_KEY, isPreset ? [] : [scenario])) {
      const note = 'Kịch bản quá lớn để tab nhớ. Tải lại trang thì phải chọn lại.'
      library.store.setState({ note })
    }
  }
  const library = createLibrary(session, config.api.endpoints, {
    unsaved,
    note: lost ? 'Có kịch bản chưa lưu không còn hợp với app này nên đã bị bỏ.' : null,
  })
  session.store.subscribe(rememberRunning)

  library.store.subscribe(({ unsaved }, before) => {
    if (unsaved === before.unsaved || remember(UNSAVED_KEY, unsaved)) return
    const note = 'Kịch bản chưa lưu quá lớn để tab nhớ. Tải file về trước khi tải lại trang.'
    library.store.setState({ note })
  })
  return { session, library }
}

let running = false
/** After a dispose the app may well have used the real API. */
let isFirstStart = true

/**
 * Call before importing the app: a router may load data as soon as it is imported. Rejects when the mock
 * cannot start, in which case the app must not be mounted.
 */
export async function startPlayground(config: PlaygroundConfig): Promise<Playground> {
  if (running) throw new Error('Playground đang chạy. Gọi dispose() trước khi chạy lại.')
  running = true
  const baseUrl = `${config.api.origin ?? location.origin}${config.api.prefix}`
  const leaked = createStore(() => false)
  if (isFirstStart) {
    watchEarlyRequests(baseUrl, performance.now(), () => {
      leaked.setState(true, true)
      console.warn(
        `Playground: app đã gọi API thật dưới ${baseUrl} trước khi Playground bật. Import app sau khi startPlayground chạy xong.`,
      )
    })
  }
  isFirstStart = false
  try {
    const { session, library } = restore(config)
    const blockedWorker = createStore<string | null>(() => null)
    const stopMock = await startMock({
      baseUrl,
      workerUrl: config.workerUrl,
      handle: session.handle,
      onWorkerBlocked: (path) => blockedWorker.setState(path, true),
    })

    const bridgePort = config.bridgePort ?? DEFAULT_BRIDGE_PORT
    const bridge = createBridge(session, bridgePort)
    const unmount = mountPanel({
      session,
      library,
      bridge,
      bridgePort,
      blockedWorker,
      leaked,
      people: config.people,
      build: config.build ?? '',
      backlog: config.backlog,
    })

    return {
      async dispose() {
        bridge.disconnect()
        unmount()
        session.stop()
        library.close()
        await stopMock()
        running = false
      },
    }
  } catch (error) {
    running = false
    throw error
  }
}
