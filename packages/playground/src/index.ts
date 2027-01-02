import { DEFAULT_BRIDGE_PORT, parseScenario, type Scenario } from '@ui-state-playground/contracts'
import { createStore } from 'zustand/vanilla'
import { createBridge } from './bridge/bridge.ts'
import { followAddress, openPage } from './browser/address.ts'
import { watchEarlyRequests } from './browser/early.ts'
import { startMock } from './browser/mock.ts'
import { leaveNotice } from './browser/notice.ts'
import { isOn } from './browser/power.ts'
import { NORMAL, type AppConfig, type PlaygroundConfig } from './config.ts'
import type { MockRequest } from './engine/engine.ts'
import { placeOf } from './limits.ts'
import { createPages, withoutIds } from './pages.ts'
import { mountFailure, mountOff, mountPanel } from './react/mount.ts'
import { createSession } from './session.ts'
import { withSpecs, type Defaults } from './spec/defaults.ts'
import { openFiles, type ApiFile } from './storage/files.ts'
import { createLibrary } from './storage/library.ts'

export type { ScenarioInput as Scenario } from '@ui-state-playground/contracts'
export type { ApiEndpoint, MockData } from './engine/engine.ts'
export type { BacklogConfig } from './backlog.ts'
export type { PlaygroundConfig } from './config.ts'
export type { PeopleConfig, Person } from './fixtures/people.ts'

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
/** Set when the running scenario is only being tried. */
const TRIAL_KEY = 'playground:trial'
const UNSAVED_KEY = 'playground:drafts'

/** Reads a list of scenarios. The app may have changed since, so they are checked again. */
function recall(key: string, { api, scenarios }: AppConfig) {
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

function restore(config: AppConfig, defaults: Defaults) {
  const { found: unsaved, lost } = recall(UNSAVED_KEY, config)
  const saved = {
    scenarioId: sessionStorage.getItem(SCENARIO_KEY),
    running: recall(RUNNING_KEY, config).found[0],
    isTrial: sessionStorage.getItem(TRIAL_KEY) === '1',
  }
  const session = createSession(config, location.origin, saved, defaults)

  let running: Scenario | null = null
  let wasTrial = false
  const rememberRunning = () => {
    const { scenario, isTrial } = session.store.getState()
    if (scenario === running && isTrial === wasTrial) return
    running = scenario
    wasTrial = isTrial
    if (isTrial) sessionStorage.setItem(TRIAL_KEY, '1')
    else sessionStorage.removeItem(TRIAL_KEY)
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
let clearFailure = () => {}

/**
 * Call before importing the app: a router may load data as soon as it is imported. Rejects when the mock
 * cannot start, in which case the app must not be mounted. The page then says why.
 */
export async function startPlayground(given: PlaygroundConfig): Promise<Playground> {
  if (running) throw new Error('Playground đang chạy. Gọi dispose() trước khi chạy lại.')
  running = true
  clearFailure()
  if (!isOn(given.startOff)) {
    isFirstStart = false
    const unmount = mountOff()
    return {
      async dispose() {
        unmount()
        running = false
      },
    }
  }
  const baseUrl = `${given.api.origin ?? location.origin}${given.api.prefix}`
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
    const files = await openFiles(given)
    const own: AppConfig = {
      ...given,
      api: { ...given.api, endpoints: given.api.endpoints ?? {} },
      scenarios: given.scenarios?.length ? given.scenarios : [NORMAL],
    }
    const use = (apiFiles: readonly ApiFile[]) => {
      const { config, defaults } = withSpecs(
        own,
        apiFiles.map(({ spec }) => spec),
      )
      return restore(config, defaults)
    }
    let parts: ReturnType<typeof restore>
    try {
      parts = use(files.apiFiles)
    } catch (error) {
      const builtIn = files.apiFiles.filter(({ at }) => at === undefined)
      if (builtIn.length === files.apiFiles.length) throw error
      // Whoever added the file could not open the panel to remove it.
      console.error('Playground: file API đã nhập không dùng được.', error)
      const message = error instanceof Error ? error.message : String(error)
      const added = files.apiFiles.filter((file) => !builtIn.includes(file))
      files.unusable.push(...added.map(({ spec: { name } }) => ({ name, message })))
      parts = use(builtIn)
    }
    const { session, library } = parts
    if (files.unusable.length) {
      const names = files.unusable.map(({ name }) => `“${name}”`).join(', ')
      leaveNotice(`File API ${names} không hợp với bản app này nên bị bỏ qua. Vào Nhập file để gỡ.`)
    }
    const blockedWorker = createStore<string | null>(() => null)
    const pages = createPages(openPage)
    const handle = (request: MockRequest) => {
      const { method, url } = request
      const { pathname, searchParams } = new URL(url)
      const { alias, params } = session.match(request) ?? {}
      const place = placeOf(session.endpoints[alias ?? '']?.path ?? '')
      const id = [...(params?.values() ?? [])].at(-1)
      pages.note(alias ?? `${method} ${withoutIds(pathname)}`, method === 'GET', {
        query: searchParams,
        row: place && id !== undefined ? { place, id } : undefined,
      })
      return session.handle(request)
    }
    const stopMock = await startMock({
      baseUrl,
      workerUrl: given.workerUrl,
      handle,
      onWorkerBlocked: (path) => blockedWorker.setState(path, true),
    })

    const stopFollowing = followAddress(pages, session.act)
    const bridgePort = given.bridgePort ?? DEFAULT_BRIDGE_PORT
    const bridge = createBridge(session, bridgePort)
    const unmount = mountPanel({
      session,
      library,
      files,
      pages,
      bridge,
      bridgePort,
      blockedWorker,
      leaked,
      people: given.people,
      build: given.build ?? '',
      backlog: given.backlog,
      base: given.workerUrl?.replace(/[^/]*$/, '') ?? '/',
    })

    return {
      async dispose() {
        bridge.disconnect()
        unmount()
        stopFollowing()
        session.stop()
        library.close()
        files.close()
        await stopMock()
        running = false
      },
    }
  } catch (error) {
    running = false
    clearFailure = mountFailure(error instanceof Error ? error.message : String(error))
    throw error
  }
}
