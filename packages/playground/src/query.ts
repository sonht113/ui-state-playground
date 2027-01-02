import { ANY } from '@ui-state-playground/contracts'

/** What a rule asks of the part behind the `?`, by name. */
export type Query = Record<string, string>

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

/** With more of them, the one that is looked for is hard to find. */
const MAX_VALUES = 5

/**
 * What a person may limit a situation to: each value that was seen, and any value of the same name.
 * The ones of a name stay together.
 */
export function queryChoices(seen: readonly string[]): string[] {
  const byName = new Map<string, string[]>()
  for (const text of seen) {
    const name = Object.keys(fromQueryText(text)).join('&')
    byName.set(name, [...(byName.get(name) ?? []), text])
  }
  return [...byName].flatMap(([name, texts]) => {
    const any = toQueryText({ [name]: ANY })
    // Several names at once, from a test case.
    return name.includes('&') || texts.includes(any) ? texts : [...texts, any]
  })
}

/** Adds what a request sent to the texts that are known, such as `page=2`. The last ones stay. */
export function noteQuery(known: readonly string[], sent: URLSearchParams): readonly string[] {
  let next = known
  for (const [name, value] of sent) {
    const text = toQueryText({ [name]: value })
    // Longer than a rule may hold.
    if (!value || value.length > 200 || next.includes(text)) continue
    const same = next.filter((item) => Object.hasOwn(fromQueryText(item), name))
    const old = same.length >= MAX_VALUES ? same[0] : undefined
    next = [...next.filter((item) => item !== old), text]
  }
  return next
}
