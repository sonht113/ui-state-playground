import { z } from 'zod'
import {
  pathParams,
  pathSegments,
  type Endpoint,
  type Endpoints,
  type Method,
} from './endpoints.ts'

export const SCENARIO_LIMITS = {
  /** A few lists of 1000 rows each. */
  fileBytes: 5 * 1024 * 1024,
  /** One for each API of a large backend. */
  rules: 200,
  responses: 10,
  rows: 1000,
  delayMs: 10_000,
} as const

/** Instead of a status: the request fails without an answer, as when the connection is lost. */
export const NETWORK_ERROR = 'networkError'

const RowId = z.union([z.int(), z.string().min(1).max(100)])
const FixtureRow = z.object({ id: RowId }).catchall(z.json())

const ScenarioResponse = z.strictObject({
  status: z.union([z.int().min(200).max(599), z.literal(NETWORK_ERROR)]),
  delayMs: z.int().min(0).max(SCENARIO_LIMITS.delayMs).default(0),
  /**
   * Requests keep getting this response until the person does something in the app. Without it an
   * app that repeats failed requests by itself is past the error before anybody sees it.
   */
  untilAction: z.boolean().optional(),
  body: z.json().optional(),
  /** Answers with the current rows of this fixture. */
  fixture: z.string().optional(),
  // What happens to the rows once this response has been delivered. The row to change is the one
  // named by the last path param.
  /** Adds a row made from what the app sent. */
  add: z.strictObject({ fixture: z.string() }).optional(),
  /** Changes a row to what the app sent. Fields that were not sent stay as they are. */
  update: z.strictObject({ fixture: z.string() }).optional(),
  /** Removes a row. With `id`, the rule must be for that row only. */
  remove: z.strictObject({ fixture: z.string(), id: RowId.optional() }).optional(),
})

/** In `query`: any value, as long as there is one. */
export const ANY = '*'

const Values = z.record(z.string(), z.string().min(1).max(200))
const Rule = z.strictObject({
  endpoint: z.string(),
  /** Exact path param values. A param left out matches any value. */
  params: Values.optional(),
  /**
   * Values behind the `?`, such as `{ page: '2' }`. Whatever else is there makes no difference. A
   * rule with more of these and of `params` wins over the one for all other requests.
   */
  query: Values.optional(),
  responses: z.array(ScenarioResponse).min(1).max(SCENARIO_LIMITS.responses),
  afterLast: z.enum(['repeatLast', 'block']),
})

export type Status = z.infer<typeof ScenarioResponse>['status']
export const NO_BODY_STATUSES: readonly Status[] = [204, 205, 304, NETWORK_ERROR]

export type ChangeKind = 'add' | 'update' | 'remove'

const isSuccess = (status: Status) => typeof status === 'number' && status >= 200 && status < 300
const CHANGES: Record<
  ChangeKind,
  { methods: readonly Method[]; fits: (status: Status) => boolean; message: string }
> = {
  add: {
    methods: ['POST'],
    fits: isSuccess,
    message: 'Chỉ dùng được với phản hồi thành công (2xx) của endpoint POST.',
  },
  update: {
    methods: ['PUT', 'PATCH', 'POST'],
    fits: isSuccess,
    message: 'Chỉ dùng được với phản hồi thành công (2xx) của endpoint PUT, PATCH hoặc POST.',
  },
  remove: {
    methods: ['DELETE'],
    fits: isSuccess,
    message: 'Chỉ dùng được với phản hồi thành công (2xx) của endpoint DELETE.',
  },
}
const CHANGE_KINDS = Object.keys(CHANGES) as ChangeKind[]

/**
 * How requests to this API most likely change the rows. `POST /orders/:id/cancel` is about a row
 * that is there already, unless `/orders/:id/…` is a list of its own.
 */
export function changeOf({ method, path }: Endpoint, endpoints: Endpoints): ChangeKind | undefined {
  const isAction =
    method === 'POST' &&
    pathParams(path).length > 0 &&
    !pathSegments(path).at(-1)?.startsWith(':') &&
    !Object.values(endpoints).some((other) => other.method === 'GET' && other.path === path)
  return isAction ? 'update' : CHANGE_KINDS.find((kind) => CHANGES[kind].methods.includes(method))
}

export const ScenarioId = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/)

const ScenarioShape = z.strictObject({
  version: z.literal(1),
  id: ScenarioId,
  name: z.string().trim().min(1).max(120),
  /** What a tester does in the app to see it. One step per line. */
  hint: z.string().trim().min(1).max(300).optional(),
  fixtures: z.record(
    z.string().regex(/^[a-z][a-zA-Z0-9]{0,63}$/),
    z.array(FixtureRow).max(SCENARIO_LIMITS.rows),
  ),
  rules: z.array(Rule).min(1).max(SCENARIO_LIMITS.rules),
})

export type FixtureRow = z.infer<typeof FixtureRow>
export type ScenarioResponse = z.infer<typeof ScenarioResponse>
export type Scenario = z.infer<typeof ScenarioShape>

type Written = z.input<typeof ScenarioShape>
type WrittenRule = Written['rules'][number]
type ResponseInput = Omit<WrittenRule['responses'][number], 'body'> & { body?: unknown }
type RuleInput = Omit<WrittenRule, 'responses'> & { responses: readonly ResponseInput[] }
/**
 * As a developer writes it. Rows and bodies may be of any type that the app has. What is in them is
 * checked when it is used.
 */
export type ScenarioInput = Omit<Written, 'fixtures' | 'rules'> & {
  fixtures: Readonly<Record<string, readonly { id: z.infer<typeof RowId> }[]>>
  rules: readonly RuleInput[]
}

type Rule = Scenario['rules'][number]
const conditionsOf = ({ params, query }: Rule) => [
  ...Object.entries(params ?? {}).map(([name, value]) => [`:${name}`, value] as const),
  ...Object.entries(query ?? {}).map(([name, value]) => [`?${name}`, value] as const),
]
const countAny = ({ query }: Rule) =>
  Object.values(query ?? {}).filter((value) => value === ANY).length

/** For sorting: the rule that says most about a request comes first, and is the one to use. */
export const compareRules = (a: Rule, b: Rule) =>
  conditionsOf(b).length - conditionsOf(a).length || countAny(a) - countAny(b)

/** Both are for exactly the same requests, so the second one would never be used. */
function isSameRequest(a: Rule, b: Rule) {
  const [mine, others] = [conditionsOf(a), new Map(conditionsOf(b))]
  return (
    a.endpoint === b.endpoint &&
    mine.length === others.size &&
    mine.every(([name, value]) => others.get(name) === value)
  )
}

/** `path` points at the field, for example `rules[1].responses[0].status`. Empty for the file. */
export type ScenarioError = { path: string; message: string }
export type ScenarioResult =
  { ok: true; scenario: Scenario } | { ok: false; errors: ScenarioError[] }

type Path = readonly PropertyKey[]

const formatPath = (path: Path) =>
  path
    .map((key) => (typeof key === 'number' ? `[${key}]` : `.${String(key)}`))
    .join('')
    .replace(/^\./, '')

const TYPE_NAMES: Record<string, string> = {
  array: 'một danh sách',
  boolean: 'true hoặc false',
  int: 'số nguyên',
  number: 'số',
  object: 'một object',
  record: 'một object',
  string: 'chuỗi',
}

function describe(issue: z.core.$ZodIssue): ScenarioError[] {
  const at = (message: string, path: Path = issue.path) => [{ path: formatPath(path), message }]
  switch (issue.code) {
    case 'unrecognized_keys':
      return issue.keys.flatMap((key) =>
        at('Trường này không có trong scenario v1.', [...issue.path, key]),
      )
    case 'invalid_type':
      if (issue.input === undefined) return at('Thiếu trường bắt buộc.')
      return at(`Phải là ${TYPE_NAMES[issue.expected] ?? issue.expected}.`)
    case 'invalid_value':
      return at(`Chỉ nhận: ${issue.values.join(', ')}.`)
    case 'too_small':
    case 'too_big': {
      const limit = issue.code === 'too_small' ? issue.minimum : issue.maximum
      const bound = issue.code === 'too_small' ? 'ít nhất' : 'tối đa'
      if (issue.origin === 'array') return at(`Phải có ${bound} ${limit} phần tử.`)
      if (issue.origin === 'string') return at(`Phải dài ${bound} ${limit} ký tự.`)
      return at(`Phải ${issue.code === 'too_small' ? 'từ' : 'không quá'} ${limit}.`)
    }
    case 'invalid_format':
    case 'invalid_key':
      return at(
        'Tên chỉ gồm chữ không dấu và số, dài tối đa 64 ký tự. id của scenario dùng thêm được dấu -.',
      )
    case 'invalid_union':
      if (issue.path[0] === 'rules' && issue.path.at(-1) === 'status') {
        // What is wrong with it as a number helps most.
        const [asNumber = []] = issue.errors
        return asNumber.flatMap((e) =>
          describe({ ...e, path: issue.path, input: issue.input } as z.core.$ZodIssue),
        )
      }
      return at('Phải là số nguyên hoặc chuỗi khác rỗng, dài tối đa 100 ký tự.')
    default:
      return at('Giá trị không hợp lệ.')
  }
}

// Rules that need more than one field, or the app's endpoint list.
function checkReferences({ fixtures, rules }: Scenario, endpoints: Endpoints): ScenarioError[] {
  const errors: ScenarioError[] = []
  const report = (path: Path, message: string) => errors.push({ path: formatPath(path), message })

  const idsOf = new Map<string, Set<FixtureRow['id']>>()
  for (const [name, rows] of Object.entries(fixtures)) {
    // Compared as text, because ids in a path are text.
    const seen = new Set<string>()
    rows.forEach(({ id }, index) => {
      if (seen.has(String(id))) report(['fixtures', name, index, 'id'], `ID ${id} bị trùng.`)
      seen.add(String(id))
    })
    idsOf.set(name, new Set(rows.map(({ id }) => id)))
  }

  rules.forEach((rule, ruleIndex) => {
    const at = (...path: Path) => ['rules', ruleIndex, ...path]
    const endpoint = Object.hasOwn(endpoints, rule.endpoint) ? endpoints[rule.endpoint] : undefined
    if (!endpoint) {
      report(at('endpoint'), `App chưa đăng ký endpoint "${rule.endpoint}".`)
      return
    }

    const params = rule.params ?? {}
    const known = pathParams(endpoint.path)
    for (const name of Object.keys(params)) {
      if (!known.includes(name)) {
        report(at('params', name), `Đường dẫn của ${rule.endpoint} không có tham số này.`)
      }
    }

    const same = rules.findIndex((other) => isSameRequest(rule, other))
    if (same < ruleIndex) {
      report(at(), `Trùng request với rules[${same}]. Gộp lại hoặc đặt params, query khác nhau.`)
    }

    rule.responses.forEach((response, index) => {
      const { status, body, fixture } = response
      const field = (...path: Path) => at('responses', index, ...path)
      if (body !== undefined && fixture !== undefined) {
        report(field('fixture'), 'Chỉ dùng một trong hai: body hoặc fixture.')
      }
      if (NO_BODY_STATUSES.includes(status)) {
        const name = body !== undefined ? 'body' : fixture !== undefined ? 'fixture' : undefined
        const what = status === NETWORK_ERROR ? 'Mất mạng thì' : `Phản hồi ${status}`
        if (name) report(field(name), `${what} không được có nội dung.`)
      }
      if (fixture !== undefined && !idsOf.has(fixture)) {
        report(field('fixture'), `Không có fixture "${fixture}".`)
      }
      for (const kind of CHANGE_KINDS) {
        const change = response[kind]
        if (!change) continue
        const { methods, fits, message } = CHANGES[kind]
        const id = kind === 'remove' ? response.remove?.id : undefined
        const ids = idsOf.get(change.fixture)
        if (!methods.includes(endpoint.method) || !fits(status)) {
          report(field(kind), message)
        } else if (kind !== 'add' && id === undefined && known.length === 0) {
          report(field(kind), `Đường dẫn của ${rule.endpoint} phải cho biết dòng nào, ví dụ :id.`)
        }
        if (!ids) {
          report(field(kind, 'fixture'), `Không có fixture "${change.fixture}".`)
        } else if (id !== undefined && !ids.has(id)) {
          report(field(kind, 'id'), `Fixture "${change.fixture}" không có ID này.`)
        } else if (id !== undefined && !Object.values(params).includes(String(id))) {
          // Otherwise deleting one row in the app would remove a different one.
          report(field(kind, 'id'), 'ID này phải trùng với ID trong params của rule.')
        }
      }
    })
  })
  return errors
}

export function parseScenario(input: unknown, endpoints: Endpoints): ScenarioResult {
  try {
    const result = ScenarioShape.safeParse(input, { reportInput: true })
    const errors = result.success
      ? checkReferences(result.data, endpoints)
      : result.error.issues.flatMap(describe)
    if (!result.success || errors.length) return { ok: false, errors }
    return { ok: true, scenario: result.data }
  } catch (error) {
    // Stack overflow while walking the input.
    if (!(error instanceof RangeError)) throw error
    return { ok: false, errors: [{ path: '', message: 'Dữ liệu lồng nhau quá sâu.' }] }
  }
}

export function parseScenarioFile(text: string, endpoints: Endpoints): ScenarioResult {
  const fail = (message: string): ScenarioResult => ({ ok: false, errors: [{ path: '', message }] })
  if (new TextEncoder().encode(text).length > SCENARIO_LIMITS.fileBytes) {
    return fail('File lớn hơn 5 MB.')
  }
  let input: unknown
  try {
    // Windows editors may add a byte order mark.
    input = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return fail('File không phải JSON hợp lệ.')
  }
  return parseScenario(input, endpoints)
}
