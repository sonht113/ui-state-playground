import {
  assertEndpoints,
  parseScenario,
  type Registry,
  type Scenario,
} from '@ui-state-playground/contracts'
import { createStore } from 'zustand/vanilla'
import { NORMAL, type AppConfig } from './config.ts'
import {
  createEngine,
  createMatcher,
  type Api,
  type LogEntry,
  type MockRequest,
} from './engine/engine.ts'
import { NO_DEFAULTS, type Defaults } from './spec/defaults.ts'
import { freeId, isSame } from './storage/ids.ts'

type SessionState = {
  scenario: Scenario
  /** The running scenario is only being tried: gone once another one runs, unless it is saved. */
  isTrial: boolean
  /** Made by people, next to the ones of the app. The library keeps this list. */
  drafts: readonly Scenario[]
  applying: boolean
  /** Requests since the scenario was started. */
  log: readonly LogEntry[]
}

/** A large backend has more APIs in its file than anybody reads. */
const MAX_LISTED = 400

/** How a scenario change ended. See `TabState` for what each one means. */
export type ApplyResult = 'applied' | 'applied_unused' | 'replaced' | 'failed'

export type Session = ReturnType<typeof createSession>

function readScenarios({ api, scenarios }: AppConfig): [Scenario, ...Scenario[]] {
  const seen = new Set<string>()
  const valid = scenarios.map((input, index) => {
    if (input === NORMAL) return NORMAL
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
  return [first ?? NORMAL, ...rest]
}

/** What the tab remembered before it was reloaded. */
export type Saved = {
  /** Id of one of the app's scenarios. */
  scenarioId?: string | null
  /** The draft or trial that was running. It wins over `scenarioId`. */
  running?: Scenario
  isTrial?: boolean
}

/**
 * Holds the running scenario. Knows nothing about MSW, React or MCP.
 * Starts with the saved scenario when it still exists, otherwise with the first one. What a scenario
 * does not answer is left to `defaults`.
 */
export function createSession(
  config: AppConfig,
  pageOrigin: string,
  saved: Saved = {},
  { complete, rowAt, describe }: Defaults = NO_DEFAULTS,
) {
  const { prefix, endpoints, origin = pageOrigin } = config.api
  assertEndpoints(endpoints)
  for (const [alias, { path }] of Object.entries(endpoints)) {
    if (!path.startsWith(prefix)) throw new Error(`Đường dẫn của ${alias} nằm ngoài ${prefix}`)
  }
  const api: Api = { origin, endpoints }
  const presets = readScenarios(config)
  const { running } = saved
  const isTrial = !!running && !!saved.isTrial
  const initial = running ?? presets.find(({ id }) => id === saved.scenarioId) ?? presets[0]
  const store = createStore<SessionState>(() => ({
    scenario: initial,
    isTrial,
    drafts: running && !isTrial ? [running] : [],
    applying: false,
    log: [],
  }))
  const listed = () => [...presets, ...store.getState().drafts]
  const all = () => {
    const { scenario, isTrial } = store.getState()
    return [...listed(), ...(isTrial ? [scenario] : [])]
  }
  const find = (id: string | undefined) => all().find((item) => item.id === id)
  const isPreset = (id: string) => presets.some((preset) => preset.id === id)

  const start = (scenario: Scenario) => {
    const created = createEngine(api, complete(scenario), () => {
      // Requests cancelled by a change belong to the scenario that was left.
      if (created === engine) store.setState({ log: created.getLog() })
    })
    return created
  }
  const match = createMatcher(api)
  let engine = start(initial)
  let run = new AbortController()

  const registry = (): Registry => ({
    // The ones of the app come first. More would not fit in one message to Claude.
    endpoints: Object.entries(endpoints)
      .slice(0, MAX_LISTED)
      .map(([alias, { method }]) => ({ alias, method })),
    presets: all().map(({ id, name }) => ({ id, name })),
  })

  /** Starts a scenario from its first turn, also when it is already running. */
  async function apply(id: string): Promise<ApplyResult> {
    const scenario = find(id)
    if (!scenario) throw new Error(`Không có kịch bản "${id}"`)
    // Once saved, it is one of the list.
    return play(scenario, !listed().includes(scenario))
  }

  /** Runs a checked scenario without adding it to the list, unless it is there already. */
  function tryOut(made: Scenario): Promise<ApplyResult> {
    const existing = find(made.id)
    if (existing && isSame(existing, made)) return apply(existing.id)
    const id = freeId(made.id, (wanted) => listed().some((item) => item.id === wanted))
    return play({ ...made, id }, true)
  }

  async function play(scenario: Scenario, isTrial: boolean): Promise<ApplyResult> {
    run.abort()
    run = new AbortController()
    const { signal } = run
    // Requests still waiting on the old scenario fail now instead of answering late.
    engine.reset()
    const current = start(scenario)
    engine = current
    store.setState({ scenario, isTrial, applying: true, log: [] })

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
    api: config.api,
    endpoints,
    presets,
    find,
    isPreset,
    registry,
    /** The scenario with an answer for these APIs, as they are when nothing is wrong. */
    complete,
    rowAt,
    describe,
    apply,
    tryOut,
    rename,
    setDrafts: (drafts: readonly Scenario[]) =>
      store.setState(({ scenario, isTrial }) => ({
        drafts,
        // It was saved, here or in another tab.
        isTrial: isTrial && !drafts.some(({ id }) => id === scenario.id),
      })),
    handle: (request: MockRequest) => engine.handle(request),
    /** The person did something in the app itself, not in the panel. */
    act: () => engine.act(),
    /** The API that a request is for. Undefined when the app did not declare it. */
    aliasOf: ({ method, url }: MockRequest) => match(method, new URL(url))?.alias,
    countRows: () => engine.countRows(),
    stop() {
      run.abort()
      engine.reset()
    },
  }
}
