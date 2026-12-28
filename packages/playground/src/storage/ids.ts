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

/** Both have been through `parseScenario`, which puts the fields in a fixed order. */
export const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
