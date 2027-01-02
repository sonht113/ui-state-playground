import {
  parseScenarioFile,
  pathParams,
  pathSegments,
  type ChangeKind,
  type Endpoints,
  type Scenario,
  type ScenarioError,
  type ScenarioResponse,
  type ScenarioResult,
} from '@ui-state-playground/contracts'
import { fromQueryText, toQueryText } from '../limits.ts'
import { findJsonError } from './json.ts'

/** What the person typed, kept as text so that half-finished input is not lost. */
export type ResponseForm = {
  key: number
  status: string
  delayMs: string
  /** Stays until the person does something in the app. */
  untilAction: boolean
  /** `none`, `body` or `fixture:<name>`. */
  content: string
  body: string
  /**
   * The list that a request adds to, changes or removes from. `param` holds the id of the row to
   * remove, when the rule is for one row.
   */
  change: { kind: ChangeKind; fixture: string; param?: string } | null
}
export type RuleForm = {
  key: number
  /** Added just now, so it is shown unfolded. */
  isNew?: boolean
  endpoint: string
  /** An empty value matches any request. */
  params: Record<string, string>
  /** As in an address, for example `page=2`. Empty matches any request. */
  query: string
  responses: ResponseForm[]
  afterLast: Scenario['rules'][number]['afterLast']
}
export type FixtureForm = {
  text: string
  /** From the last text that was a list, to keep checking the rules meanwhile. */
  rows: readonly unknown[]
}
export type ScenarioForm = {
  id: string
  name: string
  /** Empty when there is none. */
  hint: string
  fixtures: Record<string, FixtureForm>
  rules: RuleForm[]
}

let lastKey = 0
const newKey = () => ++lastKey
/** Start of `ResponseForm.content` when it is a list. */
const FIXTURE = 'fixture:'
const pretty = (value: unknown) => JSON.stringify(value, null, 2)

export const newResponse = (): ResponseForm => ({
  key: newKey(),
  status: '500',
  delayMs: '0',
  untilAction: false,
  content: 'none',
  body: '{\n  "code": "ERROR"\n}',
  change: null,
})

export const newRule = (endpoint: string): RuleForm => ({
  key: newKey(),
  isNew: true,
  endpoint,
  params: {},
  query: '',
  responses: [newResponse()],
  afterLast: 'repeatLast',
})

export const fixtureForm = (rows: readonly unknown[]): FixtureForm => ({ text: pretty(rows), rows })

export function editFixture(text: string, { rows }: FixtureForm): FixtureForm {
  const { value } = parseJson(text)
  return { text, rows: Array.isArray(value) ? value : rows }
}

function toResponseForm(response: ScenarioResponse, params: Record<string, string>): ResponseForm {
  const { status, delayMs, untilAction = false, body, fixture, add, update, remove } = response
  const param = Object.keys(params).find((name) => params[name] === String(remove?.id))
  const change = add ?? update ?? remove
  const kind = add ? 'add' : update ? 'update' : 'remove'
  return {
    ...newResponse(),
    status: String(status),
    delayMs: String(delayMs),
    untilAction,
    content: fixture !== undefined ? `${FIXTURE}${fixture}` : body !== undefined ? 'body' : 'none',
    ...(body !== undefined && { body: pretty(body) }),
    change: change ? { kind, fixture: change.fixture, param } : null,
  }
}

export function toForm({ name, hint = '', fixtures, rules }: Scenario, id: string): ScenarioForm {
  return {
    id,
    name,
    hint,
    fixtures: Object.fromEntries(
      Object.entries(fixtures).map(([key, rows]) => [key, fixtureForm(rows)]),
    ),
    rules: rules.map(({ endpoint, params = {}, query, responses, afterLast }) => ({
      key: newKey(),
      endpoint,
      params,
      query: toQueryText(query),
      responses: responses.map((response) => toResponseForm(response, params)),
      afterLast,
    })),
  }
}

function describeJsonError(text: string): string {
  const index = findJsonError(text)
  if (index === null) return 'JSON thiếu phần cuối.'
  const lines = text.slice(0, index).split('\n')
  return `JSON sai ở dòng ${lines.length}, cột ${(lines.at(-1)?.length ?? 0) + 1}.`
}

function parseJson(text: string): { value?: unknown; error?: string } {
  if (!text.trim()) return { error: 'Chưa nhập JSON.' }
  try {
    return { value: JSON.parse(text) }
  } catch {
    return { error: describeJsonError(text) }
  }
}

/** Blank becomes missing and other text stays text, so both are reported as such. */
function toNumber(text: string) {
  if (!text.trim()) return undefined
  const value = Number(text)
  return Number.isFinite(value) ? value : text
}

/**
 * The list an API most likely works on: the one shown by the GET with the most similar path, such
 * as `/api/users` for `/api/users/:id`.
 */
export function listFor(form: ScenarioForm, endpoints: Endpoints, alias: string) {
  const segmentsOf = (name: string) => pathSegments(endpoints[name]?.path ?? '')
  const own = segmentsOf(alias)
  const [best] = form.rules
    .flatMap(({ endpoint, responses }) => {
      const shown = responses.find(({ content }) => content.startsWith(FIXTURE))
      if (!shown || endpoints[endpoint]?.method !== 'GET') return []
      const other = segmentsOf(endpoint)
      const differs = own.findIndex((segment, index) => segment !== other[index])
      const shared = differs === -1 ? own.length : differs
      return [{ shared, fixture: shown.content.slice(FIXTURE.length) }]
    })
    .toSorted((a, b) => b.shared - a.shared)
  return best?.fixture ?? Object.keys(form.fixtures)[0]
}

const idOf = (row: unknown) => (row as { id?: unknown } | null)?.id

/** Checks the whole form with the same rules as a scenario file. */
export function checkForm(form: ScenarioForm, endpoints: Endpoints): ScenarioResult {
  const errors: ScenarioError[] = []
  const fixtures = Object.entries(form.fixtures).map(([name, { text, rows }]) => {
    const { value, error } = parseJson(text)
    if (error) errors.push({ path: `fixtures.${name}`, message: error })
    return [name, error ? rows : value]
  })

  const rules = form.rules.map((rule, ruleIndex) => {
    const known = pathParams(endpoints[rule.endpoint]?.path ?? '')
    const params = Object.fromEntries(
      known.map((name) => [name, rule.params[name]?.trim()]).filter(([, value]) => value),
    ) as Record<string, string>

    const query = fromQueryText(rule.query)
    if (Object.entries(query).some((pair) => pair.includes(''))) {
      const message = 'Ghi tên và giá trị, ví dụ page=2. Giá trị nào cũng được thì ghi page=*.'
      errors.push({ path: `rules[${ruleIndex}].query`, message })
    }

    const responses = rule.responses.map((response, index) => {
      const { status, delayMs, untilAction, content, change } = response
      const path = `rules[${ruleIndex}].responses[${index}]`
      const result: Record<string, unknown> = {
        status: toNumber(status),
        delayMs: toNumber(delayMs) ?? 0,
        ...(untilAction && { untilAction }),
      }
      if (content === 'body') {
        const { value, error } = parseJson(response.body)
        if (error) errors.push({ path: `${path}.body`, message: error })
        result.body = value ?? null
      } else if (content !== 'none') {
        result.fixture = content.slice(FIXTURE.length)
      }
      if (change) {
        const { kind, fixture, param } = change
        const id = kind === 'remove' && param ? params[param] : undefined
        const row = form.fixtures[fixture]?.rows.find((item) => String(idOf(item)) === id)
        result[kind] = { fixture, ...(id && { id: idOf(row) ?? id }) }
      }
      return result
    })
    const { endpoint, afterLast } = rule
    return {
      endpoint,
      ...(Object.keys(params).length && { params }),
      ...(Object.keys(query).length && { query }),
      responses,
      afterLast,
    }
  })

  const { id, name, hint } = form
  const input = {
    version: 1,
    id,
    name,
    ...(hint.trim() && { hint }),
    fixtures: Object.fromEntries(fixtures),
    rules,
  }
  let result: ScenarioResult
  try {
    result = parseScenarioFile(JSON.stringify(input), endpoints)
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    result = { ok: false, errors: [{ path: '', message: 'Dữ liệu lồng nhau quá sâu.' }] }
  }
  if (!result.ok) errors.push(...result.errors)
  else if (!errors.length) return result
  // One message per field. The first says what to fix first.
  return {
    ok: false,
    errors: errors.filter(({ path }, at) => errors.findIndex((e) => e.path === path) === at),
  }
}
