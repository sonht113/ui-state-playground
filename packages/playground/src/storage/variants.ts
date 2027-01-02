import {
  ANY,
  NETWORK_ERROR,
  pathParams,
  SCENARIO_LIMITS,
  type Scenario,
} from '@ui-state-playground/contracts'
import type { AppConfig } from '../config.ts'
import { describeLimits, toQueryText, type Limits } from '../limits.ts'
import { idFrom, isSame } from './ids.ts'

/** Situations that can be made from any scenario without writing it by hand. */
export const VARIANTS = {
  empty: 'Danh sách rỗng',
  slow: 'Tải chậm 3 giây',
  offline: 'Mất mạng',
  error: 'Lỗi server 500',
  retry: 'Lỗi 500, thử lại thì được',
  forbidden: 'Không có quyền 403',
  missing: 'Không tìm thấy 404',
} as const
export type Variant = keyof typeof VARIANTS

type Api = Pick<AppConfig['api'], 'endpoints'>
/** The only API that a variant changes, or only these requests to it. */
type Only = { alias: string; label: string; limits?: Limits }
type Rule = Scenario['rules'][number]

const SUFFIX = new RegExp(`-(${Object.keys(VARIANTS).join('|')})$`)
const inId = (alias: string) => `-${alias.replaceAll('.', '-').toLowerCase().slice(0, 30)}`
/** Before the name of the API, which tells where it ends. */
const limitsInId = ({ params, query }: Limits) => {
  const text = toQueryText({ ...params, ...query }).replaceAll(ANY, 'any')
  return `-only-${idFrom(text).slice(0, 10).replace(/-$/, '')}`
}
const withoutLimits = (id: string) => id.replace(/-only-[a-z0-9-]+$/, '')

/** What a variant was made from, so that an empty list is not made from an error. */
export function originOf(
  scenario: Scenario,
  find: (id: string) => Scenario | undefined,
  aliases: readonly string[],
): Scenario {
  if (!SUFFIX.test(scenario.id)) return scenario
  const id = scenario.id.replace(SUFFIX, '')
  const origins = ['', ...aliases.map(inId)]
    .filter((end) => id.endsWith(end))
    .map((end) => id.slice(0, id.length - end.length))
    .flatMap((start) => [find(start), find(withoutLimits(start))])
  return origins.find(Boolean) ?? scenario
}

const failure = (status: number, code: string) => ({ status, delayMs: 0, body: { code } })
const always = (response: Rule['responses'][number]) => ({
  responses: [response],
  afterLast: 'repeatLast' as const,
})

const CHANGES: Record<Exclude<Variant, 'empty'>, (rule: Rule) => Partial<Rule>> = {
  slow: ({ responses }) => ({
    responses: responses.map((response) => ({ ...response, delayMs: 3000 })),
  }),
  offline: () => always({ status: NETWORK_ERROR, delayMs: 0 }),
  error: () => always(failure(500, 'SERVER_ERROR')),
  forbidden: () => always(failure(403, 'FORBIDDEN')),
  missing: () => always(failure(404, 'NOT_FOUND')),
  retry: ({ responses }) => {
    const first = { ...failure(500, 'SERVER_ERROR'), untilAction: true }
    return { responses: [first, ...responses].slice(0, SCENARIO_LIMITS.responses) }
  },
}

type Content = Pick<Scenario, 'fixtures' | 'rules'>

export const freeName = (wanted: string, taken: object) => {
  let name = wanted
  for (let count = 2; Object.hasOwn(taken, name); count++) name = `${wanted}${count}`
  return name
}

const answersRows = ({ responses }: Rule) => responses.some(({ fixture }) => fixture !== undefined)

/** The same rule, answering with the rows of another fixture. */
const readFrom = (rule: Rule, rename: (fixture: string) => string): Rule => ({
  ...rule,
  responses: rule.responses.map((response) =>
    response.fixture === undefined ? response : { ...response, fixture: rename(response.fixture) },
  ),
})

/** Empties the lists themselves, so what the person adds shows up on every screen. */
function withoutRows({ fixtures, rules }: Scenario, isChanged: (rule: Rule) => boolean): Content {
  const lists: Scenario['fixtures'] = Object.fromEntries(
    Object.keys(fixtures).map((name) => [name, []]),
  )
  // What the app cannot do without, such as who is logged in, may come from the same rows.
  const kept = new Map<string, string>()
  const keep = (fixture: string) => {
    const name = kept.get(fixture) ?? freeName('kept', lists)
    kept.set(fixture, name)
    lists[name] = fixtures[fixture] ?? []
    return name
  }
  return {
    // Rules for one row name a row that is gone.
    rules: rules
      .filter(({ responses }) => responses.every(({ remove }) => remove?.id === undefined))
      .map((rule) => (isChanged(rule) ? rule : readFrom(rule, keep))),
    fixtures: lists,
  }
}

/** The API gets an empty list of its own, because others may show the same rows. */
function withoutRowsFor(
  { fixtures, rules }: Scenario,
  isChanged: (rule: Rule) => boolean,
): Content | undefined {
  const isEmptied = (rule: Rule) => isChanged(rule) && answersRows(rule)
  if (!rules.some(isEmptied)) return undefined
  const name = freeName('empty', fixtures)
  return {
    fixtures: { ...fixtures, [name]: [] },
    rules: rules.map((rule) => (isEmptied(rule) ? readFrom(rule, () => name) : rule)),
  }
}

/** The usual answer of an API as a rule of its own, for these requests alone. */
function ruleFor({ rules }: Scenario, { alias, limits = {} }: Only): Rule | undefined {
  const own = rules.filter(({ endpoint }) => endpoint === alias)
  const usual =
    own.find(({ params, query }) => !params && !query) ??
    // One for another row may say that this row is to be removed.
    own.find(({ params }) => isSame(params, limits.params))
  if (!usual) return undefined
  const { endpoint, responses, afterLast } = usual
  return { endpoint, ...limits, responses, afterLast }
}

/** Answers about one row, for example `/api/users/:id`, but not `/api/users/:id/files`. */
const isAboutOne = (path: string) => /\/:[^/]+$/.test(path)

/**
 * Changes one API, or every API except the ones the app cannot do without. Undefined when that
 * makes no sense, for example an empty list where no API answers with one.
 */
export function variantOf(
  source: Scenario,
  kind: Variant,
  api: Api,
  only?: Only,
): Scenario | undefined {
  const { endpoints } = api
  const limits = only?.limits
  const own = limits && ruleFor(source, only)
  const isReplaced = ({ endpoint, params, query }: Rule) =>
    endpoint === only?.alias && isSame({ params, query }, limits)
  const scenario = own
    ? { ...source, rules: [...source.rules.filter((rule) => !isReplaced(rule)), own] }
    : source
  const isChanged = (rule: Rule) =>
    limits
      ? rule === own
      : only
        ? rule.endpoint === only.alias
        : !endpoints[rule.endpoint]?.essential
  if (!scenario.rules.some(isChanged)) return undefined

  let content: Content | undefined
  if (kind === 'empty') {
    const isOne = only && isAboutOne(endpoints[only.alias]?.path ?? '')
    if (!only) content = withoutRows(scenario, isChanged)
    else if (!isOne) content = withoutRowsFor(scenario, isChanged)
  } else if (kind !== 'missing' || (only && pathParams(endpoints[only.alias]?.path ?? '').length)) {
    const change = CHANGES[kind]
    const rules = scenario.rules.map((rule) =>
      isChanged(rule) ? { ...rule, ...change(rule) } : rule,
    )
    content = { fixtures: scenario.fixtures, rules }
  }
  if (!content?.rules.length) return undefined

  const end = `${limits ? limitsInId(limits) : ''}${only ? inId(only.alias) : ''}-${kind}`
  const about = only && [only.label, limits && describeLimits(limits)].filter(Boolean).join(', ')
  const title = about ? `${VARIANTS[kind]}: ${about}` : VARIANTS[kind]
  // Without the hint, which is about what the original shows.
  return {
    version: scenario.version,
    id: `${scenario.id.slice(0, Math.min(50, 64 - end.length))}${end}`,
    name: `${title} (${scenario.name})`.slice(0, 120),
    ...content,
  }
}
