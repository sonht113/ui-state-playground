import {
  Method,
  pathParams,
  pathSegments,
  SCENARIO_LIMITS,
  type ChangeKind,
  type Method as Verb,
} from '@ui-state-playground/contracts'
import type { ApiEndpoint } from '../engine/engine.ts'
import type { Locale } from '../fixtures/people.ts'
import { aliasFor, looksEssential, singular } from '../pages.ts'
import { createSchemas, schemaOf, type Schema, type Schemas } from './sample.ts'

type Parameter = { name?: string; in?: string; $ref?: string; schema?: Schema }
type Operation = {
  summary?: string
  operationId?: string
  parameters?: Parameter[]
  requestBody?: { $ref?: string; content?: Content }
  responses?: Record<string, { $ref?: string; content?: Content }>
}
type Content = Record<
  string,
  { schema?: Schema; example?: unknown; examples?: Record<string, { value?: unknown }> }
>
type OpenApi = {
  openapi?: string
  swagger?: string
  info?: { title?: string; version?: string }
  servers?: { url?: string }[]
  /** An address may also have `parameters` that all its methods share. */
  paths?: Record<string, Record<string, Operation | Parameter[]>>
  components?: { schemas?: Record<string, Schema> }
}

type Row = Record<string, unknown> & { id: number | string }

/** What an API answers with, as far as the file says. */
export type SpecApi = {
  method: Verb
  path: `/${string}`
  label?: string
  essential?: boolean
  /** The rows it shows or changes, by the path of their list. Left out when it has none. */
  list?: string
  /** `rows`: all of them. `row`: the one in the path. `body`: always the same. `none`: nothing. */
  shows: 'rows' | 'row' | 'body' | 'none'
  status: number
  /** What a request does to the rows. */
  change?: ChangeKind
  /** For `body`. */
  body?: unknown
  respond?: ApiEndpoint['respond']
  toRow?: ApiEndpoint['toRow']
  /** Its fields in words, for a person or an AI. */
  answers: string
  /** The file does not say what it answers with. */
  isVague: boolean
}

export type Spec = {
  /** A file with the same name replaces this one. */
  name: string
  version: string
  /** By method and path, for example `GET /api/users/:id`. */
  apis: ReadonlyMap<string, SpecApi>
  /** Complete rows for each list, by its path. */
  rowAt: (list: string, index: number) => Row | undefined
  /** How many rows a list has when nobody asks for more. */
  sizeOf: (list: string) => number
  lists: readonly string[]
  /** APIs that are not under the prefix, which Playground leaves alone. */
  outside: number
}

export type SpecResult = { ok: true; spec: Spec } | { ok: false; message: string }

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Two paths of the same shape match the same requests, whatever their params are called. */
export const shapeOf = (method: string, path: string) =>
  `${method} ${path.replace(/:[^/]+/g, ':id')}`

const LIST_NAMES = ['data', 'items', 'results', 'rows', 'list', 'content', 'records', 'docs']
const ONE_NAMES = ['data', 'item', 'result', 'payload', 'response']

/** Where the rows are inside an answer, for example `['data', 'items']`. */
function findRows(schema: Schema, { options, typeOf }: Schemas, depth = 0): string[] | undefined {
  if (typeOf(schema) !== 'object' || depth > 2) return undefined
  const all = Object.entries(schema.properties ?? {}).map(
    ([name, child]) => [name, options(child)[0] ?? {}] as const,
  )
  // Something with an id is a thing by itself, and its lists are only parts of it.
  if (all.some(([name]) => name === 'id')) return undefined
  const lists = all.filter(
    ([, child]) => typeOf(child) === 'array' && typeOf(options(child.items)[0] ?? {}) === 'object',
  )
  const usual = LIST_NAMES.map((name) => lists.find(([key]) => key === name)).find(Boolean)
  const found = usual ?? (lists.length === 1 ? lists[0] : undefined)
  if (found) return [found[0]]
  for (const [name, child] of all) {
    const inside =
      ONE_NAMES.includes(name) && findRows(child, { options, typeOf } as Schemas, depth + 1)
    if (inside) return [name, ...inside]
  }
  return undefined
}

const at = (schema: Schema, path: readonly string[], { options }: Schemas): Schema =>
  path.reduce((found, name) => options(found.properties?.[name])[0] ?? {}, schema)

const PAGE = /^(page|page_?(no|number|index)|current_?page|p)$/i
const SIZE = /^(limit|per_?page|page_?size|size|take)$/i
const SKIP = /^(offset|skip)$/i
const SEARCH = /^(q|search|keyword|keywords|query|term|text)$/i
const CURSOR = /(cursor|page_?token)$/i
const TOTAL = /^(total|total(count|items|records|elements|rows)|row_?count)$/i
const DEFAULT_SIZE = 10
/** Enough to fill a page and to see the next one. */
const MANY = 25
/** For a list that always comes whole, such as the choices of a select. */
const FEW = 5

const numberIn = (params: URLSearchParams, name: RegExp) => {
  const key = [...params.keys()].find((item) => name.test(item))
  const value = Number(key && params.get(key))
  return key && Number.isInteger(value) && value >= 0 ? value : undefined
}

/**
 * The part of the rows that a request asks for, the way most servers do it. `usual` is how many a
 * page has when the request does not say.
 */
function pick(rows: readonly Row[], params: URLSearchParams, usual?: number) {
  let found = [...rows]
  for (const [name, value] of params) {
    if (!value) continue
    if (SEARCH.test(name)) {
      const words = value.toLowerCase()
      found = found.filter((row) =>
        Object.values(row).some((field) => String(field).toLowerCase().includes(words)),
      )
    } else if (rows[0] && Object.hasOwn(rows[0], name)) {
      found = found.filter((row) => value.split(',').includes(String(row[name])))
    }
  }
  const [asked, wanted, skip, cursor] = [PAGE, SIZE, SKIP, CURSOR].map((name) =>
    numberIn(params, name),
  )
  const start = skip ?? cursor
  const isPaged = asked !== undefined || wanted !== undefined || start !== undefined
  const size = wanted || (usual ?? (isPaged ? DEFAULT_SIZE : Math.max(found.length, 1)))
  const from = start ?? Math.max((asked ?? 1) - 1, 0) * size
  return {
    shown: found.slice(from, from + size),
    isPaged,
    total: found.length,
    size,
    from,
    page: asked ?? Math.floor(from / size) + 1,
    pages: Math.max(Math.ceil(found.length / size), 1),
  }
}

/** Fills in what an answer says about its page of rows, by the names that are usual for it. */
function count(value: unknown, about: ReturnType<typeof pick>): unknown {
  if (!isObject(value)) return value
  const { total, size, from, page, pages, shown } = about
  const hasMore = from + size < total
  const known: [RegExp, unknown][] = [
    [TOTAL, total],
    [/^(count|item_?count|current_?count|number_?of_?elements)$/i, shown.length],
    [/^(page_?count|total_?pages?|last_?page|pages)$/i, pages],
    [PAGE, page],
    [SIZE, size],
    [SKIP, from],
    [/^has_?(next(_?page)?|more)$/i, hasMore],
    [/^has_?prev(ious)?(_?page)?$/i, page > 1],
    [/^next_?page$/i, hasMore ? page + 1 : null],
    [/^(prev|start).*cursor$/i, null],
    // Where the next part starts. An app only sends it back.
    [CURSOR, hasMore ? from + size : null],
  ]
  return Object.fromEntries(
    Object.entries(value).map(([name, inside]) => {
      const plain = name.replace(/^total_/i, 'total')
      const match = known.find(([pattern]) => pattern.test(plain))
      if (!match || isObject(inside)) return [name, count(inside, about)]
      const [, answer] = match
      // As the file has it, because most cursors are text.
      const isText = typeof inside === 'string' && typeof answer === 'number'
      return [name, isText ? String(answer) : answer]
    }),
  )
}

/** Fields of a row that hold one of a few values, such as its status. */
type Choices = readonly (readonly [field: string, values: readonly string[]])[]

/** The value that `/orders/:id/cancel` is about, such as `cancelled`. */
function valueFor(action: string | undefined, values: readonly string[]) {
  const stem = (action ?? '').toLowerCase().replace(/(ate|e)$/, '')
  return stem.length < 4 ? undefined : values.find((value) => value.toLowerCase().startsWith(stem))
}

/**
 * What a request changes in a row. Many backends do not name the field: `{ to: 'shipped' }` sent to
 * `/orders/:id/status`, or nothing at all sent to `/orders/:id/cancel`.
 */
function changesOf(
  input: unknown,
  fields: ReadonlySet<string>,
  choices: Choices,
  action?: string,
): object {
  const sent = isObject(input) ? { ...input } : {}
  const meant: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(sent)) {
    if (fields.has(name)) continue
    const fits = choices.filter(([, values]) => values.some((known) => known === value))
    const [field] = fits.length === 1 ? (fits[0] ?? []) : []
    if (!field) continue
    meant[field] = value
    delete sent[name]
  }
  for (const [field, values] of choices) {
    const value = valueFor(action, values)
    if (value !== undefined) meant[field] ??= value
  }
  const isReadable = isObject(input) || Object.keys(meant).length > 0
  // What is not readable is refused like any other.
  return isReadable ? { ...meant, ...sent } : (input as object)
}

/** A copy of `whole` with `part` at the end of the path. */
function put(whole: unknown, [name, ...rest]: readonly string[], part: unknown): unknown {
  if (name === undefined) return part
  const own = isObject(whole) ? whole : {}
  return { ...own, [name]: put(own[name], rest, part) }
}

const cut = (text: string | undefined) => {
  const [short = ''] = (text ?? '').trim().split(/[\n,.;:(]/)
  const label = (short.trim().length > 3 ? short : (text ?? '')).trim()
  return label.length > 60 ? `${label.slice(0, 58)}…` : label || undefined
}

/** `/users/{user_id}` as Playground writes it. Undefined when it cannot match such a path. */
function pathOf(path: string): `/${string}` | undefined {
  const segments = path.split('/').slice(1)
  const own = segments.map((segment) => {
    const [, param] = /^\{([^}]+)\}$/.exec(segment) ?? []
    if (!param) return /^[\w.~-]+$/.test(segment) ? segment : undefined
    const name = param.replace(/[^a-zA-Z0-9]+(.)?/g, (_, next: string = '') => next.toUpperCase())
    return /^[a-zA-Z]/.test(name) ? `:${name}` : undefined
  })
  return own.includes(undefined) ? undefined : `/${own.join('/')}`
}

/** The servers of a file may hold the start of its paths. */
const startsOf = ({ servers = [] }: OpenApi) => [
  '',
  ...servers.flatMap(({ url = '' }) => {
    try {
      return new URL(url, 'http://x').pathname.replace(/\/$/, '') || []
    } catch {
      return []
    }
  }),
]

const contentOf = (content: Content | undefined): Schema | undefined => {
  const media =
    content?.['application/json'] ??
    Object.entries(content ?? {}).find(([type]) => /json|\*/.test(type))?.[1]
  if (!media) return undefined
  const example = media.example ?? Object.values(media.examples ?? {})[0]?.value
  const { schema } = media
  const isEmpty = !schema || (!schema.$ref && Object.keys(schema).every((key) => key === 'type'))
  return isEmpty && example !== undefined ? schemaOf(example) : schema
}

/**
 * Reads an OpenAPI 3 file, which most backends can write by themselves. Only the APIs under
 * `prefix` are of use. It never keeps what the file says as examples of ids or people.
 */
export function readOpenApi(input: unknown, prefix: string, locale: Locale = 'vi'): SpecResult {
  if (!isObject(input)) return { ok: false, message: 'File không phải tài liệu API.' }
  const file = input as OpenApi
  if (file.swagger) {
    return {
      ok: false,
      message: `File dùng Swagger ${file.swagger}. Nhờ dev xuất lại theo OpenAPI 3.`,
    }
  }
  if (!file.openapi || !isObject(file.paths)) {
    return {
      ok: false,
      message: 'File không phải tài liệu OpenAPI 3: thiếu "openapi" hoặc "paths".',
    }
  }

  const schemas = createSchemas(file, locale)
  const { options, typeOf, sample, describe } = schemas
  const starts = startsOf(file)
  const paramNamed = ({ parameters = [] }: Operation, name: RegExp) =>
    parameters
      .map((item) => schemas.resolve(item) as Parameter)
      .find((item) => name.test(item.name ?? ''))
  /** Undefined when all rows come at once. */
  const pageSizeOf = (operation: Operation) => {
    const named = (name: RegExp) => paramNamed(operation, name)
    const usual = Number(schemas.resolve(named(SIZE)?.schema).default)
    if (Number.isInteger(usual) && usual > 0) return usual
    return named(PAGE) || named(CURSOR) ? DEFAULT_SIZE : undefined
  }
  let outside = 0
  const found = new Map<string, { method: Verb; path: `/${string}`; operation: Operation }>()
  for (const [address, operations] of Object.entries(file.paths)) {
    const known = pathOf(address)
    const path =
      known &&
      starts.map((start) => `${start}${known}` as const).find((full) => full.startsWith(prefix))
    const shared = Array.isArray(operations.parameters) ? operations.parameters : []
    for (const [name, own] of Object.entries(operations)) {
      const method = Method.safeParse(name.toUpperCase())
      if (!method.success || Array.isArray(own) || !isObject(own)) continue
      const operation = { ...own, parameters: [...(own.parameters ?? []), ...shared] }
      if (!path) outside++
      else {
        const shape = shapeOf(method.data, path)
        if (!found.has(shape))
          found.set(shape, { method: method.data, path: path as `/${string}`, operation })
      }
    }
  }
  if (!found.size) {
    const message = outside
      ? `File có ${outside} API nhưng không API nào nằm dưới ${prefix}. Kiểm tra xem có đúng file của app này không.`
      : 'File không có API nào.'
    return { ok: false, message }
  }

  /** The first good answer that says what it holds. */
  const answerOf = ({ responses = {} }: Operation, method: Verb) => {
    const good = Object.entries(responses)
      .filter(([status]) => /^2\d\d$/.test(status))
      .map(([status, response]) => ({
        status: Number(status),
        schema: contentOf((schemas.resolve(response) as typeof response).content),
      }))
    const usual = method === 'POST' ? 201 : 200
    return good.find(({ schema }) => schema) ?? good[0] ?? { status: usual, schema: undefined }
  }

  const apis = [...found.values()].map(({ method, path, operation }) => {
    const { status, schema } = answerOf(operation, method)
    const segments = pathSegments(path)
    const last = segments.findLastIndex((segment) => segment.startsWith(':'))
    // `/users/:id/status` is still about a user.
    const isOne =
      last > 0 && (last === segments.length - 1 || method === 'PUT' || method === 'PATCH')
    const list = `/${(isOne ? segments.slice(0, last) : segments).join('/')}`
    const choices = options(schema)
    const isVague = !choices.some(
      (item) => typeOf(item) !== 'object' || Object.keys(item.properties ?? {}).length > 0,
    )
    /** `cancel` in `/orders/:id/cancel`. */
    const action = last > 0 && last === segments.length - 2 ? segments.at(-1) : undefined
    const place = `/${segments.slice(0, Math.max(last, 0)).join('/')}`
    return { method, path, operation, status, schema, choices, isOne, list, isVague, action, place }
  })
  type Found = (typeof apis)[number]

  type Shape = { whole: Schema; path: string[]; hasPlain: boolean }
  const rowsIn = (choices: readonly Schema[]): Shape | undefined => {
    const hasPlain = choices.some(
      (item) => typeOf(item) === 'array' && typeOf(options(item.items)[0] ?? {}) === 'object',
    )
    for (const whole of choices) {
      const path = findRows(whole, schemas)
      if (path) return { whole, path, hasPlain }
    }
    const [plain] = choices.filter((item) => typeOf(item) === 'array')
    return hasPlain && plain ? { whole: plain, path: [], hasPlain } : undefined
  }
  const itemOf = ({ whole, path }: Shape) => at(whole, path, schemas).items

  /** A single thing, which may be wrapped as `{ data: … }`. */
  const oneIn = (whole: Schema): string[] => {
    const names = Object.keys(whole.properties ?? {})
    if (names.includes('id')) return []
    const wrapped = ONE_NAMES.find((name) => typeOf(at(whole, [name], schemas)) === 'object')
    return wrapped ? [wrapped] : []
  }

  /**
   * Some backends forget to say what a list holds. The file often knows from elsewhere: a type
   * named after the list, or the same thing in another API.
   */
  function guessRows({ list }: Found): Shape | undefined {
    const what = singular(pathSegments(list).at(-1) ?? '').replace(/[^a-z0-9]/g, '')
    const named = Object.entries(file.components?.schemas ?? {})
      .filter(
        ([name]) => /many|page|list|collection/i.test(name) && name.toLowerCase().includes(what),
      )
      .map(([, schema]) => rowsIn(options(schema)))
    if (named.find(Boolean)) return named.find(Boolean)
    const detail = apis.find((other) => other.isOne && other.list === list && !other.isVague)
    if (!detail) return undefined
    const [whole = {}] = detail.choices
    const item = at(whole, oneIn(whole), schemas)
    // Wrapped as the other lists of this backend are.
    const usual = apis
      .filter((other) => other.method === 'GET' && !other.isOne)
      .map((other) => rowsIn(other.choices))
      .find(Boolean)
    if (!usual?.path.length)
      return { whole: { type: 'array', items: item }, path: [], hasPlain: true }
    const replace = (schema: Schema, [name = '', ...rest]: readonly string[]): Schema => ({
      ...schema,
      properties: {
        ...schema.properties,
        [name]: rest.length
          ? replace(at(schema, [name], schemas), rest)
          : { type: 'array', items: item },
      },
    })
    return { ...usual, whole: replace(usual.whole, usual.path) }
  }

  const lists = new Map<string, { shape: Shape; api: Found }>()
  for (const api of apis) {
    if (api.method !== 'GET' || api.isOne) continue
    const shape = rowsIn(api.choices) ?? (api.isVague ? guessRows(api) : undefined)
    if (shape) lists.set(api.list, { shape, api })
  }

  /** Whether an answer tells how many rows there are, for example in `meta`. */
  const isCounted = ({ properties = {} }: Schema, depth = 0): boolean =>
    Object.entries(properties).some(([name, child]) => {
      if (TOTAL.test(name.replace(/^total_/i, 'total'))) return true
      return depth < 2 && isCounted(options(child)[0] ?? {}, depth + 1)
    })
  function countRows({ shape, api }: { shape: Shape; api: Found }) {
    const isPaged = [PAGE, SIZE, SKIP, CURSOR].some((name) => paramNamed(api.operation, name))
    if (isPaged || isCounted(shape.whole)) return MANY
    const { properties = {} } = options(itemOf(shape))[0] ?? {}
    // Numbers for each state or role, which has no id. Twice the same one would look broken.
    const kinds = properties.id
      ? undefined
      : Object.values(properties).find((field) => options(field)[0]?.enum)
    const usual = kinds ? new Set(options(kinds)[0]?.enum).size : FEW
    const { minItems = 1, maxItems = SCENARIO_LIMITS.rows } = at(shape.whole, shape.path, schemas)
    return Math.min(Math.max(usual, minItems), Math.max(maxItems, 1), SCENARIO_LIMITS.rows)
  }
  const sizes = new Map([...lists].map(([list, own]) => [list, countRows(own)]))
  for (const [list, size] of sizes) schemas.setSize(pathSegments(list).at(-1) ?? '', size)

  // A page about one thing also works when there is no list.
  const isShown = (list: string) =>
    lists.has(list) ||
    apis.some((api) => api.method === 'GET' && api.isOne && api.list === list && !api.isVague)

  /** A row holds what any API says about it, so the details page has everything too. */
  const typesOf = new Map<string, Schema[]>()
  const addType = (list: string, schema: Schema | undefined) =>
    schema && typesOf.set(list, [...(typesOf.get(list) ?? []), schema])
  for (const api of apis) {
    if (api.isVague || !isShown(api.list) || api.method === 'DELETE') continue
    if (!api.isOne && api.method === 'GET') continue
    const [whole = {}] = api.choices
    const one = at(whole, oneIn(whole), schemas)
    // Something else, such as `{ success: true }`.
    if (typeOf(one) === 'object' && one.properties?.id) addType(api.list, one)
  }
  for (const [list, { shape }] of lists) addType(list, itemOf(shape))

  const fieldsOf = (list: string) =>
    new Set(
      (typesOf.get(list) ?? []).flatMap((type) => Object.keys(options(type)[0]?.properties ?? {})),
    )
  const choicesOf = (list: string): Choices => {
    // The list and the details page both describe the row.
    const found = new Map<string, Set<string>>()
    for (const type of typesOf.get(list) ?? []) {
      for (const [field, child] of Object.entries(options(type)[0]?.properties ?? {})) {
        const values = options(child)[0]?.enum?.filter((value) => typeof value === 'string')
        if (values?.length) found.set(field, new Set([...(found.get(field) ?? []), ...values]))
      }
    }
    return [...found].map(([field, values]) => [field, [...values]])
  }
  /** Whether `POST /orders/:id/cancel` changes the order, as far as the file says. */
  function isAct({ method, path, operation, action, place }: Found) {
    if (method !== 'POST' || !action || !isShown(place)) return false
    if (apis.some((other) => other.method === 'GET' && other.path === path)) return false
    const request = schemas.resolve(operation.requestBody) as Operation['requestBody']
    const sent = Object.entries(options(contentOf(request?.content))[0]?.properties ?? {})
    return choicesOf(place).some(
      ([field, values]) =>
        valueFor(action, values) !== undefined ||
        sent.some(
          ([name, child]) =>
            name === field ||
            options(child)[0]?.enum?.some((value) => values.some((known) => known === value)),
        ),
    )
  }

  const rowAt = (list: string, index: number): Row | undefined => {
    const types = typesOf.get(list)
    if (!types) return undefined
    const owner = pathSegments(list).at(-1) ?? ''
    const fields: Record<string, unknown> = Object.assign(
      {},
      ...types.map((type) => sample(type, owner, index)),
    )
    const detail = apis.find((api) => api.isOne && api.list === list)
    // `/users/{code}` finds a user by the code.
    const param = pathParams(detail?.path ?? '').at(-1) ?? 'id'
    const id = fields.id ?? fields[param]
    return { ...fields, id: typeof id === 'string' || typeof id === 'number' ? id : index + 1 }
  }

  const result = new Map<string, SpecApi>()
  for (const api of apis) {
    const { method, path, operation, status, isVague, action } = api
    const isDone = isAct(api)
    const isOne = api.isOne || isDone
    const list = isDone ? api.place : api.list
    const [whole = {}] = api.choices
    const isAbout = isShown(list)
    const owner = pathSegments(list).at(-1) ?? ''
    const base = {
      method,
      path,
      label: cut(operation.summary),
      ...(looksEssential(path, prefix) && { essential: true }),
      status,
    }
    const isEmpty = status === 204 || (isVague && !api.schema)
    const say = (schema: Schema | undefined) =>
      isVague && !schema ? '' : describe(schema ?? whole)
    const add = (rest: Omit<SpecApi, keyof typeof base | 'isVague'>) =>
      result.set(shapeOf(method, path), {
        ...base,
        ...rest,
        isVague: isVague && !('list' in rest) && !isEmpty,
      })

    const own = lists.get(list)
    if (method === 'GET' && !isOne && own) {
      const { shape } = own
      const sampleOf = sample(shape.whole, owner)
      // A plain list says nothing about pages, so nobody would know that rows are missing.
      const usual = shape.path.length && !shape.hasPlain ? pageSizeOf(operation) : undefined
      add({
        list,
        shows: 'rows',
        answers: `danh sách, mỗi dòng: ${describe(itemOf(shape))}`,
        respond: (rows, { url }) => {
          const about = pick(rows, url.searchParams, usual)
          // Some servers answer with a plain list unless a page is asked for.
          if (!shape.path.length || (shape.hasPlain && !about.isPaged)) return about.shown
          return put(count(sampleOf, about), shape.path, about.shown)
        },
      })
      continue
    }
    const where = oneIn(whole)
    const wrap = (row: unknown) => {
      if (!where.length) return row
      return put(sample(whole, owner), where, row)
    }
    const fields = at(whole, where, schemas).properties
    const choices = choicesOf(list)
    // `POST /orders/:id/approve` may answer with something else that has an id.
    const isRow = !isDone || choices.some(([field]) => fields?.[field])
    const isThing = method !== 'DELETE' && !isVague && !!fields?.id && isRow
    if (method === 'GET' && isOne && isAbout) {
      add({
        list,
        shows: 'row',
        answers: `một dòng: ${say(at(whole, where, schemas))}`,
        respond: (rows, { params }) => {
          const id = params[pathParams(path).at(-1) ?? '']
          const row = rows.find((item) => String(item.id) === id)
          return row && wrap(row)
        },
      })
      continue
    }
    const changesRows =
      isDone ||
      (isAbout && (method === 'POST' ? !isOne && lists.has(list) : method !== 'GET' && isOne))
    if (changesRows) {
      const change = method === 'DELETE' ? 'remove' : isOne ? 'update' : 'add'
      add({
        list,
        change,
        shows: isThing ? 'row' : isEmpty ? 'none' : 'body',
        answers: isThing ? 'dòng vừa lưu' : say(undefined),
        ...(!isThing && !isEmpty && { body: sample(whole, owner) }),
        // After a change it gets only that row.
        ...(isThing && where.length && { respond: ([row]) => wrap(row) }),
        ...(change === 'update' && {
          toRow: (input: unknown) => changesOf(input, fieldsOf(list), choices, action),
        }),
        ...(change === 'add' && {
          toRow: (input: unknown) => {
            // What the form does not send, such as when it was made.
            const now = new Date().toISOString()
            const dated = Object.fromEntries(
              Object.entries({ ...rowAt(list, 0), id: undefined }).map(([name, value]) =>
                /(created|updated|registered|joined)/i.test(name) && typeof value === 'string'
                  ? [name, now]
                  : [name, value],
              ),
            )
            return { ...dated, ...(isObject(input) ? input : {}) }
          },
        }),
      })
      continue
    }
    add({
      shows: isEmpty ? 'none' : 'body',
      answers: say(undefined),
      ...(!isEmpty && { body: isVague ? {} : sample(whole, owner) }),
    })
  }

  const { title, version } = file.info ?? {}
  return {
    ok: true,
    spec: {
      name: title?.trim() || 'API',
      version: version?.trim() ?? '',
      apis: result,
      rowAt,
      sizeOf: (list) => sizes.get(list) ?? MANY,
      lists: [...typesOf.keys()],
      outside,
    },
  }
}

/** Names for APIs that the app does not declare. The same file always gives the same names. */
export function nameApis(shapes: readonly SpecApi[], prefix: string, taken: ReadonlySet<string>) {
  const used = new Set(taken)
  return shapes.map((api) => {
    const wanted = aliasFor(api.method, api.path, prefix) || 'api'
    let alias = wanted
    for (let next = 2; used.has(alias); next++) alias = `${wanted}${next}`
    used.add(alias)
    return { alias, api }
  })
}
