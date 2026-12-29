import type { Endpoints } from '@ui-state-playground/contracts'

/** The name people read. Scenario files and Claude use the alias. */
export const labelOf = (endpoints: Endpoints, alias: string) => endpoints[alias]?.label || alias

/** Both names in plain text, because developers look for the alias. */
export function fullNameOf(endpoints: Endpoints, alias: string) {
  const label = labelOf(endpoints, alias)
  return label === alias ? alias : `${label} (${alias})`
}
