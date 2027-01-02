import {
  ANY,
  parseScenario,
  SCENARIO_LIMITS,
  type FixtureRow,
  type Scenario,
} from '@ui-state-playground/contracts'
import type { ApiEndpoint } from '../engine/engine.ts'
import { fromQueryText, type Query } from '../limits.ts'
import { singular } from '../pages.ts'
import type { Session } from '../session.ts'
import { isFailure } from '../status.ts'
import { isSame } from '../storage/ids.ts'
import { freeName } from '../storage/variants.ts'
import { plain, readOutcomes, SITUATIONS, type Outcome } from './outcome.ts'
import type { CaseApi, TestCase } from './parse.ts'

type Rule = Scenario['rules'][number]
type Answer = Rule['responses'][number]
type Endpoints = Record<string, ApiEndpoint>

/** What a person changed about a test case. The file it came from stays as it is. */
export type CaseEdit = {
  /** Chosen in the panel, in place of what the text says. */
  apis?: CaseApi[]
  /** Written in the editor. It wins over everything else. */
  scenario?: Scenario
}

export type CasePlan = {
  /**
   * `ready`: it can run. `blocked`: something in it cannot be used. `real`: only the real API can
   * show it. `open`: the text does not say what the APIs answer.
   */
  state: 'ready' | 'blocked' | 'real' | 'open'
  /** Runs also for `open`, with the usual data. Undefined for `blocked`. */
  scenario?: Scenario
  /** What the APIs answer, by alias where it is known. */
  apis: (CaseApi & { alias?: string })[]
  /** The panel worked it out from the words of the test case. */
  isGuess: boolean
  problems: string[]
  /** Method and path of APIs that nobody declared. */
  missing: string[]
}

/** `:id`, `{id}` or an id itself. Not `export`, which is another API. */
const isParam = /^[:{<]|^\d+$|^(?=.*\d)[\w-]{16,}$/

/** Written with params of any name, with or without the start that all APIs share. */
export function aliasOfCall(call: string, endpoints: Endpoints, prefix: string) {
  const [method = '', address = ''] = call.split(' ')
  const path = address.replace(/[?#].*$/, '').replace(/\/$/, '')
  const same = (known: string, wanted: string) => {
    const [a, b] = [known.split('/'), wanted.split('/')]
    return (
      a.length === b.length &&
      // An id in place of the param is fine as well.
      a.every(
        (segment, at) =>
          segment === b[at] || (segment.startsWith(':') && isParam.test(b[at] ?? '')),
      )
    )
  }
  const full = [path, `${prefix.replace(/\/$/, '')}${path}`]
  const found = Object.entries(endpoints).filter(
    ([, api]) => api.method === method && full.some((wanted) => same(api.path, wanted)),
  )
  // `/users/me` before `/users/:id`.
  return found.toSorted(
    ([, a], [, b]) => a.path.split(':').length - b.path.split(':').length,
  )[0]?.[0]
}

/** The part behind the `?`. A placeholder, or a name alone, stands for any value. */
export function queryOfCall(call: string): Query | undefined {
  const [, text = ''] = call.split('?')
  const query = Object.entries(fromQueryText(text)).map(([name, value]) => [
    name,
    !value || /^[:{<]/.test(value) ? ANY : value,
  ])
  return query.length ? Object.fromEntries(query) : undefined
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Fields that are left out stay as they are, also the ones further inside. */
function merge(whole: unknown, part: unknown): unknown {
  if (!isObject(whole) || !isObject(part)) return part
  const own = Object.entries(part).map(([name, value]) => [name, merge(whole[name], value)])
  return { ...whole, ...Object.fromEntries(own) }
}

/** Another row like this one. */
function another(row: FixtureRow, index: number, taken: ReadonlySet<string>): FixtureRow {
  const { id } = row
  if (typeof id === 'number') {
    let next = index + 1
    while (taken.has(String(next))) next++
    return { ...row, id: next }
  }
  const end = String(index + 1)
  // Keeps the length, which may be checked.
  const next = id.length > end.length + 8 ? `${id.slice(0, -end.length)}${end}` : `${id}-${end}`
  return { ...row, id: taken.has(next) ? `${id}-${end}` : next }
}

function makeRows(
  count: number,
  usual: readonly FixtureRow[],
  rowAt: (index: number) => FixtureRow | undefined,
  data: unknown,
): FixtureRow[] {
  const rows: FixtureRow[] = []
  const taken = new Set(usual.map(({ id }) => String(id)))
  for (let index = 0; index < count; index++) {
    const like = usual[index % Math.max(usual.length, 1)]
    const row =
      usual[index] ?? rowAt(index) ?? (like ? another(like, index, taken) : { id: index + 1 })
    taken.add(String(row.id))
    const change = Array.isArray(data) ? (data as unknown[])[index] : data
    rows.push(isObject(change) ? (merge(row, change) as FixtureRow) : row)
  }
  return rows
}

/** The same content without rows, for answers that the app wrote out in full. */
function emptied(body: unknown): unknown {
  if (Array.isArray(body)) return []
  if (!isObject(body)) return body
  return Object.fromEntries(
    Object.entries(body).map(([name, value]) => [
      name,
      typeof value === 'number' && /total|count/i.test(name) ? 0 : emptied(value),
    ]),
  )
}

const CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'UNPROCESSABLE',
  429: 'TOO_MANY_REQUESTS',
  500: 'SERVER_ERROR',
  503: 'UNAVAILABLE',
}

/** How an API answers when no file and no scenario says so. */
const plainAnswer = ({ method }: ApiEndpoint): Answer => ({
  status: method === 'POST' ? 201 : method === 'DELETE' ? 204 : 200,
  delayMs: 0,
  ...(method === 'GET' && { body: {} }),
})

const isGood = ({ status }: Answer) => !isFailure(status)

/**
 * Changes one API of the scenario to what the test case says. With `query` only for the requests
 * that have it.
 */
function change(
  scenario: Scenario,
  { alias, query }: { alias: string; query?: Query },
  outcomes: readonly Outcome[],
  data: unknown,
  { api, rowAt }: Pick<Session, 'api' | 'rowAt'>,
): Scenario {
  const { endpoints } = api
  const endpoint = endpoints[alias]
  if (!endpoint) return scenario
  const rule = scenario.rules.find((item) => item.endpoint === alias && !item.query)
  const usual = rule?.responses.find(isGood) ?? plainAnswer(endpoint)
  let { fixtures } = scenario
  const good = { ...usual, delayMs: 0 }

  const list = usual.fixture
  const wanted = outcomes.find(({ rows }) => rows !== undefined)?.rows
  const isError = outcomes.every(({ status }) => status !== undefined && isFailure(status))
  if (list !== undefined && !isError) {
    const rows = fixtures[list] ?? []
    const isOne = endpoint.path.split('/').at(-1)?.startsWith(':')
    const given = Array.isArray(data) ? data.length : 0
    const count = wanted ?? Math.max(rows.length, given)
    // Whoever is logged in may come from the same rows.
    const isShared = scenario.rules.some(
      ({ endpoint: other, responses }) =>
        endpoints[other]?.essential && responses.some(({ fixture }) => fixture === list),
    )
    // The other requests show the same rows.
    const isOwn = !!query || (isShared && count === 0)
    const name = isOwn ? freeName(count ? list : 'empty', fixtures) : list
    if (wanted !== undefined || data !== undefined) {
      const next = makeRows(
        count,
        rows,
        (index) => rowAt(list, index),
        isOne && Array.isArray(data) ? data[0] : data,
      )
      fixtures = { ...fixtures, [name]: next }
      good.fixture = name
    }
  } else if (usual.body !== undefined && !isError) {
    const body = wanted === 0 ? emptied(usual.body) : usual.body
    good.body = (data === undefined ? body : merge(body, data)) as typeof good.body
  }

  const responses = outcomes.flatMap(({ status, delayMs = 0 }, at): Answer[] => {
    if (status === undefined || !isFailure(status)) {
      return [{ ...good, ...(typeof status === 'number' && { status }), delayMs }]
    }
    const answer: Answer = { status, delayMs }
    if (typeof status === 'number') {
      const own = isObject(data) && outcomes.length === 1 ? data : {}
      answer.body = { code: CODES[status] ?? 'ERROR', ...own }
    }
    return [at < outcomes.length - 1 ? { ...answer, untilAction: true } : answer]
  })
  const next: Rule = {
    endpoint: alias,
    ...(query && { query }),
    responses: responses.slice(0, SCENARIO_LIMITS.responses),
    afterLast: 'repeatLast',
  }
  return {
    ...scenario,
    fixtures,
    rules: [
      ...scenario.rules.filter(
        (item) => item.endpoint !== alias || (query && !isSame(item.query, query)),
      ),
      next,
    ],
  }
}

const KEYWORDS: [RegExp, string][] = [
  [/500|loi (server|he thong|may chu)|server error|システムエラー/, SITUATIONS.error],
  [/mat mang|mat ket noi|khong co mang|offline/, SITUATIONS.offline],
  [/403|khong co quyen|khong duoc phep|forbidden|権限/, SITUATIONS.forbidden],
  [/404|khong tim thay|khong ton tai|not found/, SITUATIONS.missing],
  [
    /\brong\b|\bempty\b|khong co (du lieu|ban ghi|dong)|chua co|no data|0件|データなし/,
    SITUATIONS.empty,
  ],
  [/\bcham\b|\bslow\b|timeout|loading|qua thoi gian|dang tai/, SITUATIONS.slow],
]
const DOES: [RegExp, readonly string[]][] = [
  [/\bxoa\b|\bdelete\b|\bremove\b|削除/, ['DELETE']],
  [/\bthem\b|\btao\b|\bdang ky\b|\bcreate\b|\badd\b|登録|追加/, ['POST']],
  [/\bsua\b|cap nhat|chinh sua|\bupdate\b|\bedit\b|編集|更新/, ['PATCH', 'PUT']],
]

/** What the words of a test case say about its APIs, for text that was not prepared for the panel. */
export function guessApis(
  { title, before, expected, page }: TestCase,
  endpoints: Endpoints,
): CaseApi[] {
  const words = plain([before, title, expected].join(' '))
  const [, text] = KEYWORDS.find(([pattern]) => pattern.test(words)) ?? []
  if (!text || !page) return []
  const topic = singular(page.split('/').findLast((part) => part && !part.startsWith(':')) ?? '')
  const isAbout = ({ path }: ApiEndpoint) =>
    path.split('/').some((segment) => singular(segment) === topic)
  const near = Object.values(endpoints).filter(isAbout)
  const isOne = page.endsWith(':id')
  const reads = near.filter(({ method, path }) => method === 'GET' && isOne === /:\w+$/.test(path))
  const isError = text !== SITUATIONS.empty && text !== SITUATIONS.slow
  const [, methods] = (isError && DOES.find(([pattern]) => pattern.test(plain(title)))) || []
  const writes = near.filter(({ method }) => methods?.includes(method))
  const [found] = (methods ? writes : reads).toSorted((a, b) => a.path.length - b.path.length)
  return found ? [{ call: `${found.method} ${found.path}`, text }] : []
}

const USUAL = 'thành công'

export const scenarioIdOf = (key: string) => `case-${key}`
const MAX_HINT = 300

/** The steps, cut at the end of one when there are too many. */
function hintOf({ steps }: TestCase) {
  if (steps.length <= MAX_HINT) return steps || undefined
  const short = steps.slice(0, MAX_HINT - 2)
  return `${short.slice(0, Math.max(short.lastIndexOf('\n'), 100))}\n…`
}

type About = Pick<Session, 'api' | 'presets' | 'complete' | 'rowAt'>

/**
 * What a test case asks for, without its data. Enough for a long list. Only `planCase` finds out
 * whether the data can be used.
 */
export function outlineCase(test: TestCase, edit: CaseEdit, { api }: Pick<About, 'api'>): CasePlan {
  const { endpoints, prefix } = api
  const plan = { apis: [], isGuess: false, problems: [], missing: [] }
  if (edit.scenario) return { ...plan, state: 'ready' }
  if (test.real !== undefined && !edit.apis) return { ...plan, state: 'real' }
  const written = edit.apis ?? test.apis
  const guessed = written ? [] : guessApis(test, endpoints)
  const apis = (written ?? guessed).map((item) => ({
    ...item,
    alias: aliasOfCall(item.call, endpoints, prefix),
  }))
  const missing = apis.filter(({ alias }) => !alias).map(({ call }) => call)
  const problems = apis.flatMap(({ alias, call, text, data }) => {
    if (!alias) return []
    const outcomes = readOutcomes(text || USUAL)
    if (!outcomes) return [`${call}: không hiểu “${text}”.`]
    // The app itself picks the rows of page 2, so nobody can tell which ones to put there.
    const hasRows = outcomes.some(({ rows }) => rows) || Array.isArray(data)
    return hasRows && queryOfCall(call)
      ? [
          `${call}: riêng một query thì chỉ đặt được rỗng, chậm hoặc lỗi. Muốn đổi dữ liệu thì bỏ phần từ dấu ?.`,
        ]
      : []
  })
  const isBlocked = missing.length > 0 || problems.length > 0
  const isKnown = apis.length > 0 || !!test.apis
  return {
    apis,
    isGuess: guessed.length > 0,
    problems,
    missing,
    state: isBlocked ? 'blocked' : isKnown ? 'ready' : 'open',
  }
}

/** Turns a test case into a scenario, starting from how the app works when nothing is wrong. */
export function planCase(test: TestCase, edit: CaseEdit, session: About): CasePlan {
  const { api, presets, complete } = session
  const { endpoints } = api
  const plan = outlineCase(test, edit, session)
  if (plan.state === 'blocked' || plan.state === 'real') return plan
  const id = scenarioIdOf(test.key)
  const check = (made: Scenario): CasePlan => {
    const result = parseScenario(made, endpoints)
    if (result.ok) return { ...plan, scenario: { ...result.scenario, id } }
    const problems = result.errors.slice(0, 3).map(({ path, message }) => `${path}: ${message}`)
    return { ...plan, state: 'blocked', problems }
  }
  if (edit.scenario) return check(edit.scenario)

  let { fixtures, rules } = complete(
    presets[0],
    plan.apis.flatMap(({ alias }) => alias ?? []),
  )
  const apis = plan.apis.map((item) => ({ ...item, query: queryOfCall(item.call) }))
  // What is said about the whole API first, or it would undo what is said about one page of it.
  for (const { text, data, alias, query } of apis.toSorted(
    (a, b) => Number(!!a.query) - Number(!!b.query),
  )) {
    const outcomes = readOutcomes(text || USUAL)
    if (alias && outcomes)
      ({ fixtures, rules } = change(
        { ...presets[0], fixtures, rules },
        { alias, query },
        outcomes,
        data,
        session,
      ))
  }
  const hint = hintOf(test)
  const made: Scenario = {
    version: 1,
    id,
    name: (test.code ? `${test.code}: ${test.title}` : test.title).slice(0, 120),
    ...(hint && { hint }),
    fixtures,
    rules,
  }
  // An app without anything declared has no rules, which is fine to run but not to share.
  return rules.length ? check(made) : { ...plan, scenario: made }
}
