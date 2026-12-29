import {
  assertEndpoints,
  parseScenario,
  type Registry,
  type Scenario,
} from '@ui-state-playground/contracts'
import { createStore } from 'zustand/vanilla'
import { createEngine, type Api, type LogEntry, type MockRequest } from './engine/engine.ts'
import type { PlaygroundConfig } from './index.ts'

type SessionState = {
  scenario: Scenario
  /** Made by people, next to the ones of the app. The library keeps this list. */
  drafts: readonly Scenario[]
  applying: boolean
  /** Requests since the scenario was started. */
  log: readonly LogEntry[]
}

/** How a scenario change ended. See `TabState` for what each one means. */
export type ApplyResult = 'applied' | 'applied_unused' | 'replaced' | 'failed'

export type Session = ReturnType<typeof createSession>

function readScenarios({ api, scenarios }: PlaygroundConfig): [Scenario, ...Scenario[]] {
  const seen = new Set<string>()
  const valid = scenarios.map((input, index) => {
    const result = parseScenario(input, api.endpoints)
    if (!result.ok) {
      const details = result.errors.slice(0, 3).map(({ path, message }) => `${path}: ${message}`)
      throw new Error(`Kịch bản thứ ${index + 1} không hợp lệ. ${details.join(' ')}`)
    }
    const { id } = result.scenario
    if (seen.has(id)) throw new Error(`Có hai kịch bản cùng id "${id}".`)
    seen.add(id)
    return result.scenario
  })
  const [first, ...rest] = valid
  if (!first) throw new Error('Cần ít nhất một kịch bản.')
  return [first, ...rest]
}

/** What the tab remembered before it was reloaded. */
export type Saved = {
  /** Id of one of the app's scenarios. */
  scenarioId?: string | null
  /** The draft that was running. It wins over `scenarioId`. */
  running?: Scenario
}

/**
 * Holds the running scenario. Knows nothing about MSW, React or MCP.
 * Starts with the saved scenario when it still exists, otherwise with the first one.
 */
export function createSession(config: PlaygroundConfig, pageOrigin: string, saved: Saved = {}) {
  const { prefix, endpoints, origin = pageOrigin } = config.api
  assertEndpoints(endpoints)
  for (const [alias, { path }] of Object.entries(endpoints)) {
    if (!path.startsWith(prefix)) throw new Error(`Đường dẫn của ${alias} nằm ngoài ${prefix}`)
  }
  const api: Api = { origin, endpoints }
  const presets = readScenarios(config)
  const { running } = saved
  const initial = running ?? presets.find(({ id }) => id === saved.scenarioId) ?? presets[0]
  const store = createStore<SessionState>(() => ({
    scenario: initial,
    drafts: running ? [running] : [],
    applying: false,
    log: [],
  }))
  const all = () => [...presets, ...store.getState().drafts]
  const find = (id: string | undefined) => all().find((item) => item.id === id)
  const isPreset = (id: string) => presets.some((preset) => preset.id === id)

  const start = (scenario: Scenario) => {
    const created = createEngine(api, scenario, () => {
      // Requests cancelled by a change belong to the scenario that was left.
      if (created === engine) store.setState({ log: created.getLog() })
    })
    return created
  }
  let engine = start(initial)
  let run = new AbortController()

  const registry = (): Registry => ({
    endpoints: Object.entries(endpoints).map(([alias, { method }]) => ({ alias, method })),
    presets: all().map(({ id, name }) => ({ id, name })),
  })

  /** Starts a scenario from its first turn, also when it is already running. */
  async function apply(id: string): Promise<ApplyResult> {
    const scenario = find(id)
    if (!scenario) throw new Error(`Không có kịch bản "${id}"`)

    run.abort()
    run = new AbortController()
    const { signal } = run
    // Requests still waiting on the old scenario fail now instead of answering late.
    engine.reset()
    const current = start(scenario)
    engine = current
    store.setState({ scenario, applying: true, log: [] })

    const replaced = new Promise<'replaced'>((resolve) =>
      signal.addEventListener('abort', () => resolve('replaced'), { once: true }),
    )
    const refresh = async () => config.refresh()
    const refreshed = refresh().then(
      () => 'loaded' as const,
      () => 'rejected' as const,
    )
    const outcome = await Promise.race([refreshed, replaced])
    if (outcome === 'replaced') return outcome
    store.setState({ applying: false })

    // A refresh may fail because the scenario answers with an error, which is what was asked for.
    const log = current.getLog()
    if (log.some((entry) => entry.outcome === 'answered')) return 'applied'
    return outcome === 'loaded' || log.length > 0 ? 'applied_unused' : 'failed'
  }

  /** Changes the name of the running scenario without starting it again. */
  function rename(name: string) {
    store.setState(({ scenario }) => ({ scenario: { ...scenario, name } }))
  }

  return {
    store,
    endpoints,
    presets,
    find,
    isPreset,
    registry,
    apply,
    rename,
    setDrafts: (drafts: readonly Scenario[]) => store.setState({ drafts }),
    handle: (request: MockRequest) => engine.handle(request),
    countRows: () => engine.countRows(),
    stop() {
      run.abort()
      engine.reset()
    },
  }
}
