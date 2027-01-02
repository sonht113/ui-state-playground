import { pathSegments, type Endpoint, type Scenario } from '@ui-state-playground/contracts'
import { createStore } from 'zustand/vanilla'
import type { AppConfig } from './config.ts'
import { noteQuery, noteRow } from './limits.ts'
import { isSame } from './storage/ids.ts'

type Api = Pick<AppConfig['api'], 'prefix' | 'endpoints'>
type Rule = Scenario['rules'][number]

type PagesState = {
  /** The open page, without the ids in its address. */
  page: string
  /**
   * What each page has called: the alias, or the method and path of an API that is not declared.
   * Stays in this tab, because an address may say who or what is being looked at.
   */
  calls: Readonly<Record<string, readonly string[]>>
  /** What was behind the `?` of each API, such as `page=2`. Stays in this tab as well. */
  queries: Readonly<Record<string, readonly string[]>>
  /** Ids in the addresses, by where they were. See `placeOf`. */
  rows: Readonly<Record<string, readonly string[]>>
}

/** What a request says besides which API it is for. */
type Sent = { query?: URLSearchParams; row?: { place: string; id: string } }

export type Pages = ReturnType<typeof createPages>

/** A number, or something long with digits in it, such as a UUID. */
const isId = (segment: string) =>
  /^\d+$/.test(segment) || (segment.length >= 16 && /\d/.test(segment))

/** The same for every row, so that `/users/7` and `/users/42` are one page. */
export const withoutIds = (path: string) =>
  path
    .split('/')
    .map((segment) => (isId(segment) ? ':id' : segment))
    .join('/')
    .replace(/(.)\/$/, '$1')

/** The page the way people call it. What comes before a # is the same for every page. */
export const nameOfPage = (page: string) => page.slice(page.indexOf('#') + 1) || '/'

/** Remembers which APIs each page calls. `where` tells the address of the open page. */
export function createPages(where: () => string) {
  const store = createStore<PagesState>(() => ({ page: where(), calls: {}, queries: {}, rows: {} }))
  /** What was read since the person last did something, or since the page was opened. */
  let recent: { call: string; isNew: boolean }[] = []

  /**
   * Notices that another page was opened. A router may load the data first and change the address
   * after that, so what was just read belongs to the new page. Going back works the other way
   * around: the address changes first.
   */
  function look(isBack = false) {
    const { page: left, calls } = store.getState()
    const page = where()
    if (page === left) return
    const moved = isBack ? [] : recent
    recent = []
    const isGone = (call: string) => moved.some((item) => item.isNew && item.call === call)
    const own = moved.map(({ call }) => call)
    store.setState({
      page,
      calls: {
        ...calls,
        [left]: (calls[left] ?? []).filter((call) => !isGone(call)),
        [page]: [...new Set([...(calls[page] ?? []), ...own])],
      },
    })
  }

  return {
    store,
    look,
    /** The person did something in the app or the panel. */
    act() {
      look()
      recent = []
    },
    /** The open page sent a request. */
    note(call: string, isRead: boolean, { query, row }: Sent = {}) {
      look()
      const { page, calls, queries, rows } = store.getState()
      const sent = noteQuery(queries[call] ?? [], query ?? new URLSearchParams())
      if (sent !== queries[call]) store.setState({ queries: { ...queries, [call]: sent } })
      const ids = row && noteRow(rows[row.place] ?? [], row.id)
      if (ids && ids !== rows[row.place]) store.setState({ rows: { ...rows, [row.place]: ids } })
      const known = calls[page] ?? []
      const isNew = !known.includes(call)
      if (isRead && !recent.some((item) => item.call === call)) recent.push({ call, isNew })
      if (isNew) store.setState({ calls: { ...calls, [page]: [...known, call] } })
    },
  }
}

/** Good enough to tell that `companyId` belongs to `/companies`. */
export const singular = (word: string) =>
  word
    .toLowerCase()
    .replace(/ies$/, 'y')
    .replace(/(ss|us|x|ch|sh)es$/, '$1')
    .replace(/([^sui])s$/, '$1')
const isParam = (segment: string | undefined) => !!segment?.startsWith(':')

/** What an API is about: `user` and `lock` for `/admin/users/:id/lock`. */
const topicsOf = (path: string) =>
  pathSegments(path)
    .filter(
      (segment, at, all) => !isParam(segment) && (at === all.length - 1 || isParam(all[at + 1])),
    )
    .map(singular)

const listOf = ({ path }: Endpoint) => path.replace(/(\/:[^/]+)+$/, '')
const isUnder = (list: string, { path }: Endpoint) => `${path}/`.startsWith(`${list}/`)

/** Without one of these nobody gets into the app. */
const ESSENTIAL =
  /^\/(.*\/)?(auth|login|logout|sign-?in|refresh(-token)?|token|session|me|whoami|csrf(-token)?|current-?user)(\/(login|logout|refresh|token|me))?$/i

/** Whether an API looks like one the app cannot do without, going by its address. */
export const looksEssential = (path: string, prefix: string) =>
  ESSENTIAL.test(path.slice(prefix.length - 1))

export type PageApis = {
  /** Called by the page: reads first, then what has its name, then what few other pages call. */
  called: string[]
  /** Not called yet. Changes that fit the page, going by the addresses. */
  likely: string[]
  /** Method and path of APIs that are not declared. */
  undeclared: string[]
  /** Everything above that has an alias, and what every page needs. */
  all: ReadonlySet<string>
  /**
   * Called on any page so far, for an answer that every page uses, such as who is logged in. An app
   * asks for it once, so the open page may not have called it.
   */
  shared: ReadonlySet<string>
}

/** The APIs that matter on the open page. */
export function apisOn({ page, calls }: PagesState, { prefix, endpoints }: Api): PageApis {
  const seen = calls[page] ?? []
  const isDeclared = (call: string) => Object.hasOwn(endpoints, call)
  const isRead = (call: string) => (endpoints[call]?.method ?? 'GET') === 'GET'
  const pagesWith = (call: string) =>
    Object.values(calls).filter((others) => others.includes(call)).length

  const words = new Set(page.split(/[/#]/).filter(Boolean).map(singular))
  /** Whether the page and the API have the same name, as `/users/new` and `/api/users` do. */
  const isNamed = (call: string) => {
    const path = endpoints[call]?.path ?? call.split(' ')[1] ?? ''
    return topicsOf(path.slice(prefix.length - 1)).some((word) => words.has(word))
  }
  const declaredOrder = Object.keys(endpoints)
  const own = [...seen].sort(
    (a, b) =>
      Number(isRead(b)) - Number(isRead(a)) ||
      Number(isNamed(b)) - Number(isNamed(a)) ||
      pagesWith(a) - pagesWith(b) ||
      // Requests sent together arrive in any order, and the list should not change every time.
      declaredOrder.indexOf(a) - declaredOrder.indexOf(b),
  )
  const declared = own.filter(isDeclared)
  // On its own page, such as login, it is what the person is there for.
  const isShown = (alias: string) => !endpoints[alias]?.essential || isNamed(alias)
  const isShared = (call: string) => {
    const api = isDeclared(call) && endpoints[call]
    return !!api && (api.essential || looksEssential(api.path, prefix))
  }

  const called = declared.filter(isShown)
  const lists = called.flatMap((alias) => endpoints[alias] ?? []).map(listOf)
  const changes = Object.entries(endpoints)
    .filter(([alias, { method }]) => method !== 'GET' && !own.includes(alias) && isShown(alias))
    .map(([alias, endpoint]) => ({ alias, isNear: lists.some((list) => isUnder(list, endpoint)) }))
  // A page may read other lists just to fill a select, so its own name says more.
  const hasName = [...Object.keys(endpoints), ...seen].some(isNamed)
  const likely = changes.filter(({ alias, isNear }) => (hasName ? isNamed(alias) : isNear))
  return {
    called,
    likely: likely.map(({ alias }) => alias),
    undeclared: own.filter((call) => !isDeclared(call)),
    all: new Set([...declared, ...likely.map(({ alias }) => alias)]),
    shared: new Set(Object.values(calls).flat().filter(isShared)),
  }
}

/**
 * The APIs that answer differently than in `normal`, by alias. A scenario that changes none on the
 * open page looks the same there. APIs it does not answer at all are left out: it was not made for
 * their screens.
 */
export function changedApis(scenario: Scenario, normal: Scenario): string[] {
  const rulesFor = ({ rules }: Scenario, alias: string) =>
    rules.filter(({ endpoint }) => endpoint === alias)
  const rowsOf = ({ fixtures }: Scenario, rules: readonly Rule[]) =>
    rules.flatMap(({ responses }) => responses.map(({ fixture }) => fixtures[fixture ?? '']))
  return [...new Set(scenario.rules.map(({ endpoint }) => endpoint))].filter((alias) => {
    const [mine, usual] = [rulesFor(scenario, alias), rulesFor(normal, alias)]
    return !isSame(mine, usual) || !isSame(rowsOf(scenario, mine), rowsOf(normal, usual))
  })
}

export const camel = (text: string) =>
  text
    .toLowerCase()
    .replace(/^[^a-z]+/, '')
    .replace(/[^a-z0-9]+([a-z0-9])/g, (_, next: string) => next.toUpperCase())
    .replace(/[^a-zA-Z0-9]/g, '')
const VERBS: Record<string, string> = { POST: 'create', DELETE: 'delete' }

/** A name for an API that has none, for example `users.detail`. `:id` stands for every param. */
export function aliasFor(method: string, path: string, prefix: string): string {
  const names = pathSegments(path.slice(prefix.length - 1))
    .filter((segment) => !isParam(segment))
    .flatMap((segment) => camel(segment) || [])
  const isOne = isParam(pathSegments(path).at(-1))
  // `stats.total` says enough by itself.
  const reading = isOne ? 'detail' : names.length > 1 ? [] : 'list'
  const verb = VERBS[method] ?? (method === 'GET' ? reading : 'update')
  return [...names, verb].flat().join('.')
}

/** Code to paste into the config for APIs that are not declared. The data is left to the developer. */
export function declarationFor(undeclared: readonly string[], prefix: string): string {
  const found = undeclared.map((call) => {
    const [method = '', address = ''] = call.split(' ')
    let count = 0
    // Every param needs its own name.
    const path = address.replace(/:id/g, () => (++count > 1 ? `:id${count}` : ':id'))
    return { alias: aliasFor(method, path, prefix), method, path }
  })
  const endpoints = found.map(
    ({ alias, method, path }) => `'${alias}': { method: '${method}', path: '${path}', label: '' },`,
  )
  const rules = found.map(({ alias, method }) => {
    const answer = method === 'DELETE' ? '{ status: 204 }' : '{ status: 200, body: {} }'
    return `{ endpoint: '${alias}', responses: [${answer}], afterLast: 'repeatLast' },`
  })
  return ['// api.endpoints', ...endpoints, '', '// rules của từng kịch bản', ...rules].join('\n')
}
