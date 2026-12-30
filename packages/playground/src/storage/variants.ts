import { NETWORK_ERROR, SCENARIO_LIMITS, type Scenario } from '@ui-state-playground/contracts'

/** Situations that can be made from any scenario without writing it by hand. */
export const VARIANTS = {
  empty: 'Danh sách rỗng',
  slow: 'Tải chậm 3 giây',
  offline: 'Mất mạng',
  error: 'Lỗi server 500',
  retry: 'Lỗi 500, thử lại thì được',
  forbidden: 'Không có quyền 403',
} as const
export type Variant = keyof typeof VARIANTS

/** The only API that a variant changes. */
type Only = { alias: string; label: string }
type Rule = Scenario['rules'][number]

const SUFFIX = new RegExp(`-(${Object.keys(VARIANTS).join('|')})$`)
const inId = (alias: string) => `-${alias.replaceAll('.', '-').toLowerCase().slice(0, 30)}`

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
    .map((end) => find(id.slice(0, id.length - end.length)))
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
  retry: ({ responses }) => ({
    responses: [failure(500, 'SERVER_ERROR'), ...responses].slice(0, SCENARIO_LIMITS.responses),
  }),
}

type Content = Pick<Scenario, 'fixtures' | 'rules'>

function withoutRows({ fixtures, rules }: Scenario): Content {
  return {
    fixtures: Object.fromEntries(Object.keys(fixtures).map((name) => [name, []])),
    // Rules for one row name a row that is gone.
    rules: rules.filter(({ responses }) =>
      responses.every(({ remove }) => remove?.id === undefined),
    ),
  }
}

/** The API gets an empty list of its own, because others may show the same rows. */
function withoutRowsFor(alias: string, { fixtures, rules }: Scenario): Content | undefined {
  const answersRows = ({ endpoint, responses }: Rule) =>
    endpoint === alias && responses.some(({ fixture }) => fixture !== undefined)
  if (!rules.some(answersRows)) return undefined

  let name = 'empty'
  for (let count = 2; Object.hasOwn(fixtures, name); count++) name = `empty${count}`
  const change = (response: Rule['responses'][number]) =>
    response.fixture === undefined ? response : { ...response, fixture: name }
  return {
    fixtures: { ...fixtures, [name]: [] },
    rules: rules.map((rule) =>
      answersRows(rule) ? { ...rule, responses: rule.responses.map(change) } : rule,
    ),
  }
}

/**
 * Changes every API, or only one of them. Undefined when nothing would be left to answer, for
 * example without any list.
 */
export function variantOf(scenario: Scenario, kind: Variant, only?: Only): Scenario | undefined {
  let content: Content | undefined
  if (kind === 'empty') {
    content = only ? withoutRowsFor(only.alias, scenario) : withoutRows(scenario)
  } else {
    const change = CHANGES[kind]
    const rules = scenario.rules.map((rule) =>
      !only || rule.endpoint === only.alias ? { ...rule, ...change(rule) } : rule,
    )
    content = { fixtures: scenario.fixtures, rules }
  }
  if (!content?.rules.length) return undefined

  const end = `${only ? inId(only.alias) : ''}-${kind}`
  const title = only ? `${VARIANTS[kind]}: ${only.label}` : VARIANTS[kind]
  // Without the hint, which is about what the original shows.
  return {
    version: scenario.version,
    id: `${scenario.id.slice(0, Math.min(50, 64 - end.length))}${end}`,
    name: `${title} (${scenario.name})`.slice(0, 120),
    ...content,
  }
}
