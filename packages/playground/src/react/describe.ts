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

type Tag = { text: string; tone: '' | 'good' | 'bad' | 'slow' }

/** A few words that tell scenarios apart in the list. */
export function describeTags({ fixtures, rules }: Scenario): Tag[] {
  const turns = rules.flatMap(({ responses }) => responses)
  const failing = rules
    .filter(({ responses }) => responses.some(({ status }) => status >= 400))
    .map(({ responses }) => responses.map(({ status }) => status).join(' → '))
  const delay = Math.max(...turns.map(({ delayMs }) => delayMs))
  const rows = Object.values(fixtures).reduce((sum, items) => sum + items.length, 0)
  const tags: Tag[] = [...new Set(failing)].slice(0, 2).map((text) => ({ text, tone: 'bad' }))
  if (delay >= 1000) {
    tags.push({ text: `chờ ${(delay / 1000).toLocaleString('vi')} giây`, tone: 'slow' })
  }
  if (!tags.length && Object.keys(fixtures).length) {
    tags.push(rows ? { text: `${rows} dòng`, tone: 'good' } : { text: 'rỗng', tone: '' })
  }
  return tags
}
