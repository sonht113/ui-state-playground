import type { Scenario } from '@ui-state-playground/contracts'

export const describeTarget = (endpoint: string, params: Record<string, string> = {}) =>
  [
    endpoint,
    ...Object.entries(params)
      .filter(([, value]) => value)
      .map((pair) => pair.join('=')),
  ].join(' ')

type Turn = { status: number | string; delayMs: number | string }

export const describeTurns = (turns: readonly Turn[]) =>
  turns
    .map(({ status, delayMs }) => (Number(delayMs) ? `${status} sau ${delayMs} ms` : status))
    .join(' → ')

type Line = { target: string; before?: string; after?: string }

function describeParts(scenario: Scenario) {
  const parts = new Map<string, { text: string; content: string }>()
  for (const [name, rows] of Object.entries(scenario.fixtures)) {
    parts.set(`Dữ liệu ${name}`, { text: `${rows.length} dòng`, content: JSON.stringify(rows) })
  }
  for (const rule of scenario.rules) {
    const { endpoint, params, responses, afterLast } = rule
    const end = afterLast === 'block' ? ', hết lượt thì chặn' : ''
    const text = `${describeTurns(responses)}${end}`
    parts.set(describeTarget(endpoint, params), { text, content: JSON.stringify(rule) })
  }
  return parts
}

/** What changes when `after` runs instead of `before`. Parts that stay the same are left out. */
export function describeChanges(before: Scenario, after: Scenario): Line[] {
  const [old, next] = [describeParts(before), describeParts(after)]
  return [...new Set([...old.keys(), ...next.keys()])].flatMap((target) => {
    const [a, b] = [old.get(target), next.get(target)]
    if (a?.content === b?.content) return []
    const detail = a?.text === b?.text ? ' (nội dung khác)' : ''
    return [{ target, before: a?.text, after: b && `${b.text}${detail}` }]
  })
}
