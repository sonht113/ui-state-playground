import {
  ANY,
  assertEndpoints,
  compareRules,
  NO_BODY_STATUSES,
  pathParams,
  pathSegments,
  type Endpoint,
  type FixtureRow,
  type Scenario,
  type Status,
} from '@ui-state-playground/contracts'
import { isFailure } from '../status.ts'
import { asJson, createRows, toData, type MockData } from './rows.ts'

export type { MockData }

type ApiRequest = { url: URL; params: Record<string, string> }

export type ApiEndpoint = Endpoint & {
  /**
   * Builds the body from the current fixture rows, the way the real API would.
   * Without it the rows are sent as they are. Return undefined to answer 404. After adding or
   * updating a row it gets only that row.
   */
  respond?(rows: FixtureRow[], request: ApiRequest): unknown
  /**
   * Turns what the app sent into fields of a fixture row, for responses that add or update one.
   * Without it they are taken as they are. `row` is the row being updated.
   */
  toRow?(input: unknown, request: ApiRequest & { row?: FixtureRow }): object
  /**
   * Does the work of the real API, for what `respond` and `toRow` cannot say: a request that
   * changes several rows, or an answer made from several fixtures or from what the app sent. Runs
   * for a successful response that says nothing about content or rows by itself. What it returns is
   * sent as JSON, or as it is when it is a `Response`, for example a file. Returning nothing
   * answers a GET with 404 and the others without content.
   */
  handle?(data: MockData, request: ApiRequest & { input: unknown }): unknown
  /**
   * The app cannot be used while this one fails, for example login or who is logged in. Templates
   * leave it alone, unless a person picks it by name.
   */
  essential?: boolean
}

export type Api = {
  /** The only origin this engine answers for, for example `https://api.test`. */
  origin: string
  endpoints: Record<string, ApiEndpoint>
}

export type MockRequest = {
  method: string
  url: string
  signal?: AbortSignal
  /** What the app sent. Only read when the app's own code or a row needs it. */
  readBody?: (withFiles: boolean) => Promise<unknown>
}

export type MockReply = {
  status: Status
  /** Left out when the response has no content. */
  body?: unknown
  /** Sent as it is, in place of `body`. */
  response?: Response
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
  status: Status | null
  /** `broken`: code in the config of the app threw an error. */
  outcome: 'answered' | 'blocked' | 'cancelled' | 'broken'
}

const LOG_LIMIT = 200

type Rule = Scenario['rules'][number]
type Progress = {
  /** Requests so far. */
  turn: number
  /** The response that the last one got, from 1. */
  step: number
  /** What the person had done when that response arrived. null while it is on its way. */
  seenAt: number | null
}

/** Finds the endpoint a request is for. */
export function createMatcher({ origin, endpoints }: Api) {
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

/** The id of the row that a request is about, for example 42 in `/api/users/42`. */
const idIn = (path: string, params: ReadonlyMap<string, string>) =>
  params.get(pathParams(path).at(-1) ?? '')

/** Whether the query of a request has these values. A name may be there more than once. */
const hasQuery = ({ searchParams }: URL, query: Record<string, string> = {}) =>
  Object.entries(query).every(([name, value]) => {
    const sent = searchParams.getAll(name)
    return value === ANY ? sent.some(Boolean) : sent.includes(value)
  })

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
  const rules = original.rules.toSorted(compareRules)

  const startSession = () => ({
    progress: new Map<Rule, Progress>(),
    rows: createRows(original.fixtures),
    log: [] as LogEntry[],
    logged: 0,
    ended: new AbortController(),
  })
  let session = startSession()
  /** How often the person did something in the app. */
  let actions = 0

  /** Rejects when the request is cancelled or the scenario is reset while it waits. */
  async function handle(request: MockRequest): Promise<MockReply> {
    const { method, url: address, signal, readBody } = request
    const url = new URL(address)
    // Kept for the whole request, so one that outlives a reset cannot touch the new session.
    const own = session
    const { progress, rows, log, ended } = own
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
    const rule = rules.find(
      (item) =>
        item.endpoint === alias &&
        Object.entries(item.params ?? {}).every(([name, value]) => params.get(name) === value) &&
        hasQuery(url, item.query),
    )
    if (!rule) return block('MOCK_UNHANDLED', alias, null)

    // Taken before waiting, so requests sent together keep their order.
    const last = progress.get(rule) ?? { turn: 0, step: 0, seenAt: null }
    const isHeld =
      !!rule.responses[last.step - 1]?.untilAction &&
      (last.seenAt === null || last.seenAt === actions)
    const now: Progress = {
      turn: last.turn + 1,
      step: isHeld ? last.step : last.step + 1,
      seenAt: isHeld ? last.seenAt : null,
    }
    progress.set(rule, now)
    const { turn, step } = now
    const response =
      rule.responses[step - 1] ?? (rule.afterLast === 'repeatLast' ? rule.responses.at(-1) : null)
    if (!response) return block('MOCK_EXHAUSTED', alias, turn)

    const { status, body, fixture, add, update, remove } = response
    const { path = '/', respond, toRow, handle: work } = api.endpoints[alias] ?? {}
    const saysNothing = body === undefined && fixture === undefined && !add && !update && !remove
    const isWork = !!work && saysNothing && !isFailure(status)
    let input: unknown
    try {
      if (add || update || isWork) input = await readBody?.(isWork)
      await wait(response.delayMs, signal ? AbortSignal.any([signal, ended.signal]) : ended.signal)
    } catch (reason) {
      write({ endpoint: alias, turn, status: null, outcome: 'cancelled' })
      throw reason
    }

    const current = progress.get(rule)
    if (current?.step === step) current.seenAt = actions

    const answer = (reply: MockReply) => {
      write({ endpoint: alias, turn, status: reply.status, outcome: 'answered' })
      return reply
    }
    const notFound = () => answer({ status: 404, body: { code: 'NOT_FOUND' } })
    const about = { url, params: Object.fromEntries(params) }

    async function reply(): Promise<MockReply> {
      if (isWork) {
        const result = await work(toData(rows), { ...about, input })
        if (result instanceof Response) {
          // It can be read only once, and the app may keep one to answer with every time.
          return answer({ status: result.status, response: result.clone() })
        }
        if (NO_BODY_STATUSES.includes(status)) return answer({ status })
        if (result === undefined) return method === 'GET' ? notFound() : answer({ status })
        return answer({ status, body: asJson(result) })
      }

      let saved: FixtureRow | undefined
      if (remove) {
        const row = rows.find(remove.fixture, remove.id ?? idIn(path, params))
        if (row) rows.remove(remove.fixture, row)
        // A rule for one row keeps its answer when that row is gone already.
        else if (remove.id === undefined) return notFound()
      }
      if (add || update) {
        const row = update && rows.find(update.fixture, idIn(path, params))
        if (update && !row) return notFound()
        const sent = toRow ? toRow(input, { ...about, row: structuredClone(row) }) : input
        if (typeof sent !== 'object' || sent === null || Array.isArray(sent)) {
          return answer({ status: 400, body: { code: 'MOCK_UNREADABLE' } })
        }
        const fields = asJson(sent) as object
        if (add) saved = rows.add(add.fixture, fields)
        else if (update && row) saved = rows.update(update.fixture, row, fields)
      }

      // An app usually gets back what it saved.
      const isSilent = body !== undefined || NO_BODY_STATUSES.includes(status)
      const one = fixture === undefined && !isSilent ? saved : undefined
      if (fixture !== undefined || one) {
        // Copied, so the caller cannot change the data of later responses.
        const shown = structuredClone(one ? [one] : [...rows.get(fixture ?? '')])
        const content = respond ? respond(shown, about) : one ? shown[0] : shown
        return content === undefined ? notFound() : answer({ status, body: content })
      }
      return answer(body === undefined ? { status } : { status, body: structuredClone(body) })
    }

    try {
      return await reply()
    } catch (error) {
      // Without this the app gets an error that looks like its own, and nobody knows where from.
      console.error(`Playground: code của API "${alias}" trong config bị lỗi.`, error)
      write({ endpoint: alias, turn, status: 500, outcome: 'broken' })
      return { status: 500, body: { code: 'MOCK_CODE_FAILED', message: String(error) } }
    }
  }

  return {
    handle,
    /** The person did something in the app, such as pressing a button to try again. */
    act() {
      actions++
    },
    countRows: () => session.rows.count(),
    getLog: (): readonly LogEntry[] => [...session.log],
    /** Back to the first turn with the original rows. Waiting requests are cancelled. */
    reset() {
      const previous = session
      session = startSession()
      previous.ended.abort(new DOMException('Kịch bản đã được chạy lại.', 'AbortError'))
    },
  }
}
