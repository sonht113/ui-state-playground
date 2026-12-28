import {
  assertEndpoints,
  type Endpoint,
  type FixtureRow,
  pathSegments,
  type Scenario,
} from '@ui-state-playground/contracts'

export type ApiEndpoint = Endpoint & {
  /**
   * Builds the body from the current fixture rows, the way the real API would.
   * Without it the rows are sent as they are. Return undefined to answer 404.
   */
  respond?(rows: FixtureRow[], request: { url: URL; params: Record<string, string> }): unknown
}

export type Api = {
  /** The only origin this engine answers for, for example `https://api.test`. */
  origin: string
  endpoints: Record<string, ApiEndpoint>
}

export type MockRequest = { method: string; url: string; signal?: AbortSignal }

export type MockReply = {
  status: number
  /** Left out when the response has no content. */
  body?: unknown
}

/** Holds no URL, params or data, so it is safe to show and share. */
export type LogEntry = {
  /** Increases within a session, so entries keep their identity when old ones are dropped. */
  id: number
  at: number
  /** null when the request matches no registered endpoint. */
  endpoint: string | null
  /** 1 for the first request a rule receives. null when no rule matches. */
  turn: number | null
  /** null when the request was cancelled. */
  status: number | null
  outcome: 'answered' | 'blocked' | 'cancelled'
}

const LOG_LIMIT = 200

type Rule = Scenario['rules'][number]

function createMatcher({ origin, endpoints }: Api) {
  const list = Object.entries(endpoints)
    .map(([alias, { method, path }]) => ({ alias, method, segments: pathSegments(path) }))
    // `/users/me` is tried before `/users/:id`.
    .sort((a, b) => rank(a.segments).localeCompare(rank(b.segments), 'en'))

  return (method: string, url: URL) => {
    if (url.origin !== origin) return null
    const actual = pathSegments(url.pathname)
    for (const { alias, segments, ...endpoint } of list) {
      if (endpoint.method !== method || segments.length !== actual.length) continue
      const params = matchSegments(segments, actual)
      if (params) return { alias, params }
    }
    return null
  }
}

const rank = (segments: string[]) => segments.map((s) => (s.startsWith(':') ? '1' : '0')).join('')

function matchSegments(expected: string[], actual: string[]) {
  const params = new Map<string, string>()
  for (const [index, segment] of expected.entries()) {
    const value = decode(actual[index] ?? '')
    if (!segment.startsWith(':')) {
      if (value !== segment) return null
    } else if (value) {
      params.set(segment.slice(1), value)
    } else {
      return null
    }
  }
  return params
}

function decode(segment: string) {
  try {
    return decodeURIComponent(segment)
  } catch {
    return null
  }
}

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    if (ms === 0) return resolve()
    const onAbort = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export type Engine = ReturnType<typeof createEngine>

/** Runs a scenario that `parseScenario` has accepted for the same endpoints. */
export function createEngine(api: Api, scenario: Scenario, onLog?: () => void) {
  assertEndpoints(api.endpoints)
  const match = createMatcher(api)
  const original = structuredClone(scenario)

  const startSession = () => ({
    turns: new Map<Rule, number>(),
    fixtures: new Map<string, FixtureRow[]>(Object.entries(original.fixtures)),
    log: [] as LogEntry[],
    logged: 0,
    ended: new AbortController(),
  })
  let session = startSession()

  /** Rejects when the request is cancelled or the scenario is reset while it waits. */
  async function handle({ method, url: address, signal }: MockRequest): Promise<MockReply> {
    const url = new URL(address)
    // Kept for the whole request, so one that outlives a reset cannot touch the new session.
    const own = session
    const { turns, fixtures, log, ended } = own
    const write = (entry: Omit<LogEntry, 'id' | 'at'>) => {
      log.push({ id: ++own.logged, at: Date.now(), ...entry })
      if (log.length > LOG_LIMIT) log.shift()
      onLog?.()
    }
    const block = (code: string, endpoint: string | null, turn: number | null): MockReply => {
      write({ endpoint, turn, status: 501, outcome: 'blocked' })
      return { status: 501, body: { code } }
    }

    const target = match(method, url)
    if (!target) return block('MOCK_UNHANDLED', null, null)
    const { alias, params } = target
    const rule = original.rules.find(
      (item) =>
        item.endpoint === alias &&
        Object.entries(item.params ?? {}).every(([name, value]) => params.get(name) === value),
    )
    if (!rule) return block('MOCK_UNHANDLED', alias, null)

    // Taken before waiting, so requests sent together keep their order.
    const turn = (turns.get(rule) ?? 0) + 1
    turns.set(rule, turn)
    const response =
      rule.responses[turn - 1] ?? (rule.afterLast === 'repeatLast' ? rule.responses.at(-1) : null)
    if (!response) return block('MOCK_EXHAUSTED', alias, turn)

    try {
      await wait(response.delayMs, signal ? AbortSignal.any([signal, ended.signal]) : ended.signal)
    } catch (reason) {
      write({ endpoint: alias, turn, status: null, outcome: 'cancelled' })
      throw reason
    }

    const { status, body, fixture, remove } = response
    if (remove) {
      const rows = fixtures.get(remove.fixture) ?? []
      fixtures.set(
        remove.fixture,
        rows.filter((row) => row.id !== remove.id),
      )
    }
    const answer = (reply: MockReply) => {
      write({ endpoint: alias, turn, status: reply.status, outcome: 'answered' })
      return reply
    }
    // Copied, so the caller cannot change the data of later responses.
    if (fixture !== undefined) {
      const rows = structuredClone(fixtures.get(fixture) ?? [])
      const respond = api.endpoints[alias]?.respond
      const content = respond ? respond(rows, { url, params: Object.fromEntries(params) }) : rows
      if (content === undefined) return answer({ status: 404, body: { code: 'NOT_FOUND' } })
      return answer({ status, body: content })
    }
    return answer(body === undefined ? { status } : { status, body: structuredClone(body) })
  }

  return {
    handle,
    countRows: () =>
      Object.fromEntries([...session.fixtures].map(([name, rows]) => [name, rows.length])),
    getLog: (): readonly LogEntry[] => [...session.log],
    /** Back to the first turn with the original rows. Waiting requests are cancelled. */
    reset() {
      const previous = session
      session = startSession()
      previous.ended.abort(new DOMException('Kịch bản đã được chạy lại.', 'AbortError'))
    },
  }
}
