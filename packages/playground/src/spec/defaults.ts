import { changeOf, type FixtureRow, type Scenario } from '@ui-state-playground/contracts'
import type { AppConfig } from '../config.ts'
import type { ApiEndpoint } from '../engine/engine.ts'
import { camel } from '../pages.ts'
import { nameApis, shapeOf, type Spec, type SpecApi } from './openapi.ts'

type Rule = Scenario['rules'][number]

export type Defaults = {
  /**
   * Adds how these APIs answer when nothing is wrong, unless the scenario says so itself. All APIs
   * when left out.
   */
  complete: (scenario: Scenario, aliases?: Iterable<string>) => Scenario
  /** A complete row for a list, for example the 30th. Undefined when no file describes it. */
  rowAt: (fixture: string, index: number) => FixtureRow | undefined
  /** What an API answers with, in words. */
  describe: (alias: string) => string | undefined
}

export const NO_DEFAULTS: Defaults = {
  complete: (scenario) => scenario,
  rowAt: () => undefined,
  describe: () => undefined,
}

/** The list that the first scenario of the app already uses for an API. */
function fixtureOf(config: AppConfig, alias: string | undefined): string | undefined {
  const [first] = config.scenarios as Partial<Scenario>[]
  const rule = first?.rules?.find(({ endpoint }) => endpoint === alias)
  return rule?.responses?.find(({ fixture }) => fixture)?.fixture
}

function ruleFor(alias: string, api: SpecApi, fixture: string | undefined): Rule {
  const { method, status, body } = api
  const response: Rule['responses'][number] = { status, delayMs: 0 }
  if (body !== undefined) response.body = body as typeof response.body
  if (fixture) {
    const kind = changeOf(method)
    if (kind) response[kind] = { fixture }
    else response.fixture = fixture
  }
  return { endpoint: alias, responses: [response], afterLast: 'repeatLast' }
}

/**
 * Adds the APIs of the files to the ones the app declares. What the app says about an API wins.
 * When two files hold the same API, the later one does.
 */
export function withSpecs(config: AppConfig, specs: readonly Spec[]) {
  if (!specs.length) return { config, defaults: NO_DEFAULTS }
  const { prefix, endpoints: declared } = config.api
  const aliasOf = new Map(
    Object.entries(declared).map(([alias, { method, path }]) => [shapeOf(method, path), alias]),
  )
  const all = new Map<string, { api: SpecApi; spec: Spec }>()
  for (const spec of specs) for (const [shape, api] of spec.apis) all.set(shape, { api, spec })

  // Sorted, so that a name does not depend on where the API is in the file.
  const added = [...all.keys()].filter((shape) => !aliasOf.has(shape)).toSorted()
  const named = nameApis(
    added.flatMap((shape) => all.get(shape)?.api ?? []),
    prefix,
    new Set(Object.keys(declared)),
  )
  const endpoints: Record<string, ApiEndpoint> = { ...declared }
  for (const { alias, api } of named) {
    const { method, path, label, essential, respond, toRow } = api
    aliasOf.set(shapeOf(method, path), alias)
    endpoints[alias] = {
      method,
      path,
      label: label ?? `${method} /${path.slice(prefix.length)}`,
      ...(essential && { essential }),
      ...(respond && { respond }),
      ...(toRow && { toRow }),
    }
  }

  const fixtures = new Map<string, { list: string; spec: Spec }>()
  const nameOf = new Map<string, string>()
  const nameList = (list: string, spec: Spec) => {
    const known = nameOf.get(list)
    if (known) return known
    const [last = '', before = ''] = list.split('/').toReversed().map(camel).filter(Boolean)
    const wanted = [
      fixtureOf(config, aliasOf.get(`GET ${list}`)),
      last,
      `${before}${last.charAt(0).toUpperCase()}${last.slice(1)}`,
    ].filter((name) => name !== undefined && /^[a-z]/.test(name))
    let name = wanted.find((item) => item && !fixtures.has(item))
    for (let count = 2; !name; count++) {
      const next = `${last || 'rows'}${count}`
      if (!fixtures.has(next)) name = next
    }
    name = name.slice(0, 60)
    nameOf.set(list, name)
    fixtures.set(name, { list, spec })
    return name
  }

  const rules = new Map<string, Rule>()
  const words = new Map<string, string>()
  for (const [shape, { api, spec }] of all) {
    const alias = aliasOf.get(shape)
    if (!alias) continue
    rules.set(alias, ruleFor(alias, api, api.list && nameList(api.list, spec)))
    words.set(alias, api.answers)
  }

  const made = new Map<string, FixtureRow[]>()
  const rowAt = (fixture: string, index: number) => {
    const found = fixtures.get(fixture)
    return found?.spec.rowAt(found.list, index) as FixtureRow | undefined
  }
  const rowsOf = (fixture: string) => {
    const { spec, list } = fixtures.get(fixture) ?? {}
    const length = (list && spec?.sizeOf(list)) || 0
    const rows =
      made.get(fixture) ?? Array.from({ length }, (_, index) => rowAt(fixture, index) ?? []).flat()
    made.set(fixture, rows)
    return rows
  }

  const defaults: Defaults = {
    rowAt,
    describe: (alias) => words.get(alias),
    complete(scenario, aliases = rules.keys()) {
      // A rule for page 2 alone leaves the other pages to the file.
      const answered = new Set(
        scenario.rules.filter(({ query }) => !query).map(({ endpoint }) => endpoint),
      )
      const missing = [...new Set(aliases)].filter((alias) => !answered.has(alias))
      const own = missing.flatMap((alias) => rules.get(alias) ?? [])
      if (!own.length) return scenario
      const lists = own.flatMap(({ responses }) =>
        responses.flatMap(({ fixture, add, update, remove }) =>
          [fixture, add?.fixture, update?.fixture, remove?.fixture].filter(
            (name) => name !== undefined,
          ),
        ),
      )
      const rows = lists.filter((name) => !Object.hasOwn(scenario.fixtures, name))
      return {
        ...scenario,
        fixtures: {
          ...scenario.fixtures,
          ...Object.fromEntries(rows.map((name) => [name, rowsOf(name)])),
        },
        rules: [...scenario.rules, ...own],
      }
    },
  }
  return { config: { ...config, api: { ...config.api, endpoints } }, defaults }
}
