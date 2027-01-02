import { ANY, pathParams } from '@ui-state-playground/contracts'

/** Values by name: what a rule asks of the part behind the `?`, or of the path. */
export type Query = Record<string, string>
export type Limits = { params?: Query; query?: Query }

const encode = (text: string) => text.replace(/[%&+#=]/g, encodeURIComponent)

/** As in an address, but readable: `page=2&q=màn hình`. */
export const toQueryText = (query: Query = {}) =>
  Object.entries(query)
    .map(([name, value]) => `${encode(name)}=${encode(value)}`)
    .join('&')

/** Also takes the whole part of an address, with its `?`. */
export const fromQueryText = (text: string): Query =>
  Object.fromEntries(new URLSearchParams(text.trim()))

/** For people: `page=2, q bất kỳ`. */
export const describeQuery = (query: Query = {}) =>
  Object.entries(query)
    .map(([name, value]) => (value === ANY ? `${name} bất kỳ` : `${name}=${value}`))
    .join(', ')

/** One choice as text: `page=2` for a query, `:id=42` for a row. */
export const limitsOf = (choice: string): Limits =>
  choice.startsWith(':')
    ? { params: fromQueryText(choice.slice(1)) }
    : { query: fromQueryText(choice) }
export const describeLimits = ({ params, query }: Limits) =>
  [describeQuery(params), describeQuery(query)].filter(Boolean).join(', ')

/** With more of them, the one that is looked for is hard to find. */
const MAX_VALUES = 5
/** More calls than these say nothing new about what an app sends. */
const MAX_CALLS = 50

const keep = (known: readonly string[], text: string, most: number) =>
  known.includes(text) ? known : [...known.slice(1 - most), text]

/** Adds what one request had behind its `?`, which may be nothing. */
export function noteQuery(known: readonly string[], sent: URLSearchParams) {
  const fields = [...sent].filter(([, value]) => value && value.length <= 200)
  const text = fields.map(([name, value]) => toQueryText({ [name]: value })).join('&')
  return keep(known, text, MAX_CALLS)
}

/**
 * What tells the requests of an app apart: each value, and any value of the same name. What is the
 * same in all of them, such as how many rows a page has, would be no choice at all.
 */
export function queryChoices(calls: readonly string[] = []): string[] {
  const all = calls.map((text) => new URLSearchParams(text))
  const names = new Set(all.flatMap((sent) => [...sent.keys()]))
  return [...names].flatMap((name) => {
    const values = [...new Set(all.flatMap((sent) => sent.getAll(name)))].slice(-MAX_VALUES)
    const isAlways = all.every((sent) => sent.has(name))
    if (isAlways && values.length === 1) return []
    return [...values, ...(isAlways ? [] : [ANY])].map((value) => toQueryText({ [name]: value }))
  })
}

/**
 * Where the row of an API is, for example `/api/orders/:` for `/api/orders/:id/cancel`. Undefined
 * when it is about no row.
 */
export function placeOf(path: string): string | undefined {
  const end = path.lastIndexOf('/:')
  return end < 0 ? undefined : `${path.slice(0, end).replace(/:[^/]+/g, ':')}/:`
}
export const noteRow = (known: readonly string[], id: string) => keep(known, id, MAX_VALUES)

/** The rows that the app asked for or changed, whichever API it was. */
export function rowChoices(
  path: string,
  rows: Readonly<Record<string, readonly string[]>>,
): string[] {
  const name = pathParams(path).at(-1)
  const seen = rows[placeOf(path) ?? ''] ?? []
  return name === undefined ? [] : seen.map((id) => `:${toQueryText({ [name]: id })}`)
}
