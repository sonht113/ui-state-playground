import { SCENARIO_LIMITS, type Scenario } from '@ui-state-playground/contracts'

/** Situations that can be made from any scenario without writing it by hand. */
export const VARIANTS = {
  empty: 'Danh sách rỗng',
  slow: 'Tải chậm 3 giây',
  error: 'Lỗi server 500',
  retry: 'Lỗi 500, thử lại thì được',
  forbidden: 'Không có quyền 403',
} as const
export type Variant = keyof typeof VARIANTS

const SUFFIX = new RegExp(`-(${Object.keys(VARIANTS).join('|')})$`)

/** What a variant was made from, so that an empty list is not made from an error. */
export const originOf = (scenario: Scenario, find: (id: string) => Scenario | undefined) =>
  (SUFFIX.test(scenario.id) && find(scenario.id.replace(SUFFIX, ''))) || scenario

const failure = (status: number, code: string) => ({ status, delayMs: 0, body: { code } })

/** Undefined when nothing would be left to answer, for example without any list. */
export function variantOf(scenario: Scenario, kind: Variant): Scenario | undefined {
  const { fixtures, rules } = scenario
  const always = (response: Scenario['rules'][number]['responses'][number]) =>
    rules.map((rule) => ({ ...rule, responses: [response], afterLast: 'repeatLast' as const }))

  const change = {
    empty: () => ({
      fixtures: Object.fromEntries(Object.keys(fixtures).map((name) => [name, []])),
      // Those rules name rows that are gone.
      rules: rules.filter(({ responses }) => !responses.some(({ remove }) => remove)),
    }),
    slow: () => ({
      fixtures,
      rules: rules.map((rule) => ({
        ...rule,
        responses: rule.responses.map((response) => ({ ...response, delayMs: 3000 })),
      })),
    }),
    error: () => ({ fixtures, rules: always(failure(500, 'SERVER_ERROR')) }),
    forbidden: () => ({ fixtures, rules: always(failure(403, 'FORBIDDEN')) }),
    retry: () => ({
      fixtures,
      rules: rules.map((rule) => ({
        ...rule,
        responses: [failure(500, 'SERVER_ERROR'), ...rule.responses].slice(
          0,
          SCENARIO_LIMITS.responses,
        ),
      })),
    }),
  }[kind]()
  if (!change.rules.length) return undefined
  return {
    ...scenario,
    ...change,
    id: `${scenario.id.slice(0, 50)}-${kind}`,
    name: `${VARIANTS[kind]} (${scenario.name})`.slice(0, 120),
  }
}
