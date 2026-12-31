import type { Scenario } from '@ui-state-playground/contracts'

const MAX_NAME = 120

/** Adds a number when the id is taken. The result always fits the 64 characters of an id. */
export function freeId(wanted: string, isTaken: (id: string) => boolean): string {
  if (!isTaken(wanted)) return wanted
  const base = wanted.slice(0, 56)
  let count = 2
  while (isTaken(`${base}-${count}`)) count++
  return `${base}-${count}`
}

/** A copy under another id and name. The id may still need `freeId`. */
export function copyOf(scenario: Scenario, idSuffix: string, nameSuffix: string): Scenario {
  return {
    ...scenario,
    id: `${scenario.id.slice(0, 50)}-${idSuffix}`,
    name: `${scenario.name.slice(0, MAX_NAME - nameSuffix.length - 1)} ${nameSuffix}`,
  }
}

/** Readable in the name of a shared file. The id may still need `freeId`. */
export const idFrom = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 50)
    .replace(/^-|-$/g, '') || 'kich-ban'

/**
 * Whether two values would be the same JSON, in whatever order their fields are. What was made just
 * now has them in another order than what was read back.
 */
export function isSame(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const [mine, other] = [a, b].map((value) =>
    Object.entries(value).filter(([, field]) => field !== undefined),
  )
  if (mine?.length !== other?.length) return false
  const fields = new Map(other)
  return !!mine?.every(([name, field]) => fields.has(name) && isSame(field, fields.get(name)))
}
