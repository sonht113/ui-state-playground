import {
  parseScenarioFile,
  pathParams,
  type Endpoints,
  type Scenario,
  type ScenarioError,
  type ScenarioResponse,
  type ScenarioResult,
} from '@ui-state-playground/contracts'

/** What the person typed, kept as text so that half-finished input is not lost. */
export type ResponseForm = {
  key: number
  status: string
  delayMs: string
  /** `none`, `body` or `fixture:<name>`. */
  content: string
  body: string
  /** Removes the row whose id is the value of this path param. */
  remove: { fixture: string; param: string } | null
}
export type RuleForm = {
  key: number
  /** Added just now, so it is shown unfolded. */
  isNew?: boolean
  endpoint: string
  /** An empty value matches any request. */
  params: Record<string, string>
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
  fixtures: Record<string, FixtureForm>
  rules: RuleForm[]
}

let lastKey = 0
const newKey = () => ++lastKey
const pretty = (value: unknown) => JSON.stringify(value, null, 2)

export const newResponse = (): ResponseForm => ({
  key: newKey(),
  status: '500',
  delayMs: '0',
  content: 'none',
  body: '{\n  "code": "ERROR"\n}',
  remove: null,
})

export const newRule = (endpoint: string): RuleForm => ({
  key: newKey(),
  isNew: true,
  endpoint,
  params: {},
  responses: [newResponse()],
  afterLast: 'repeatLast',
})

export const fixtureForm = (rows: readonly unknown[]): FixtureForm => ({ text: pretty(rows), rows })

export function editFixture(text: string, { rows }: FixtureForm): FixtureForm {
  const { value } = parseJson(text)
  return { text, rows: Array.isArray(value) ? value : rows }
}

function toResponseForm(response: ScenarioResponse, params: Record<string, string>): ResponseForm {
  const { status, delayMs, body, fixture, remove } = response
  const param = Object.keys(params).find((name) => params[name] === String(remove?.id))
  return {
    ...newResponse(),
    status: String(status),
    delayMs: String(delayMs),
    content: fixture !== undefined ? `fixture:${fixture}` : body !== undefined ? 'body' : 'none',
    ...(body !== undefined && { body: pretty(body) }),
    remove: remove && param ? { fixture: remove.fixture, param } : null,
  }
}

export function toForm({ name, fixtures, rules }: Scenario, id: string): ScenarioForm {
  return {
    id,
    name,
    fixtures: Object.fromEntries(
      Object.entries(fixtures).map(([key, rows]) => [key, fixtureForm(rows)]),
    ),
    rules: rules.map(({ endpoint, params = {}, responses, afterLast }) => ({
      key: newKey(),
      endpoint,
      params,
      responses: responses.map((response) => toResponseForm(response, params)),
      afterLast,
    })),
  }
}

/** Whether the text is wrong already, not just unfinished. */
function isBroken(text: string): boolean {
  try {
    JSON.parse(text)
    return false
  } catch (error) {
    if (/end of JSON|Unterminated/.test(String(error))) return false
    const position = /position (\d+)/.exec(String(error))?.[1]
    return position === undefined || Number(position) < text.length
  }
}

/** Chrome seldom says where JSON is wrong, so this looks for the first wrong character. */
function describeJsonError(text: string): string {
  if (!isBroken(text)) return 'JSON thiếu phần cuối.'
  let [good, broken] = [0, text.length]
  while (broken - good > 1) {
    const middle = (good + broken) >> 1
    if (isBroken(text.slice(0, middle))) broken = middle
    else good = middle
  }
  const lines = text.slice(0, broken).split('\n')
  return `JSON sai ở dòng ${lines.length}, cột ${lines.at(-1)?.length || 1}.`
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

    const responses = rule.responses.map((response, index) => {
      const { status, delayMs, content, remove } = response
      const path = `rules[${ruleIndex}].responses[${index}]`
      const result: Record<string, unknown> = {
        status: toNumber(status),
        delayMs: toNumber(delayMs) ?? 0,
      }
      if (content === 'body') {
        const { value, error } = parseJson(response.body)
        if (error) errors.push({ path: `${path}.body`, message: error })
        result.body = value ?? null
      } else if (content !== 'none') {
        result.fixture = content.slice('fixture:'.length)
      }
      if (remove) {
        const id = params[remove.param]
        if (!id) {
          const message = `Điền ${remove.param} của API này trước, để biết xóa dòng nào.`
          errors.push({ path: `${path}.remove.id`, message })
        }
        const row = form.fixtures[remove.fixture]?.rows.find((item) => String(idOf(item)) === id)
        result.remove = { fixture: remove.fixture, id: idOf(row) ?? id ?? '' }
      }
      return result
    })
    const { endpoint, afterLast } = rule
    return { endpoint, ...(Object.keys(params).length && { params }), responses, afterLast }
  })

  const { id, name } = form
  const input = { version: 1, id, name, fixtures: Object.fromEntries(fixtures), rules }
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
