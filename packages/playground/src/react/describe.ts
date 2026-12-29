import type { Endpoints, Scenario } from '@ui-state-playground/contracts'
import { describeStatus, isFailure } from '../status.ts'
import type { NameProps } from './Name.tsx'

/** An API and the path params it is limited to. */
export const describeApi = (
  endpoints: Endpoints,
  alias: string,
  params: Record<string, string> = {},
): NameProps => ({
  label: endpoints[alias]?.label,
  code: [
    alias,
    ...Object.entries(params)
      .filter(([, value]) => value)
      .map((pair) => pair.join('=')),
  ].join(' '),
})

type Turn = { status: number | string; delayMs: number | string }

export const describeTurns = (turns: readonly Turn[]) =>
  turns
    .map(({ status, delayMs }) =>
      [describeStatus(status), Number(delayMs) && `sau ${delayMs} ms`].filter(Boolean).join(' '),
    )
    .join(' → ')

type Part = { name: NameProps; text: string; content: string }
type Line = { name: NameProps; before?: string; after?: string }

function describeParts({ fixtures, rules }: Scenario, endpoints: Endpoints) {
  const lists = Object.entries(fixtures).map(([code, rows]) => ({
    name: { label: 'Dữ liệu', code },
    text: `${rows.length} dòng`,
    content: JSON.stringify(rows),
  }))
  const apis = rules.map((rule) => {
    const end = rule.afterLast === 'block' ? ', hết lượt thì chặn' : ''
    return {
      name: describeApi(endpoints, rule.endpoint, rule.params),
      text: `${describeTurns(rule.responses)}${end}`,
      content: JSON.stringify(rule),
    }
  })
  return new Map<string, Part>(
    [...lists, ...apis].map((part) => [`${part.name.label} ${part.name.code}`, part]),
  )
}

/** What changes when `after` runs instead of `before`. Parts that stay the same are left out. */
export function describeChanges(before: Scenario, after: Scenario, endpoints: Endpoints): Line[] {
  const [old, next] = [describeParts(before, endpoints), describeParts(after, endpoints)]
  return [...new Map([...old, ...next])].flatMap(([key, { name }]) => {
    const [a, b] = [old.get(key), next.get(key)]
    if (a?.content === b?.content) return []
    const detail = a?.text === b?.text ? ' (nội dung khác)' : ''
    return [{ name, before: a?.text, after: b && `${b.text}${detail}` }]
  })
}

type Tag = { text: string; tone: '' | 'good' | 'bad' | 'slow' }

/** A few words that tell scenarios apart in the list. */
export function describeTags({ fixtures, rules }: Scenario): Tag[] {
  const turns = rules.flatMap(({ responses }) => responses)
  const failing = rules
    .filter(({ responses }) => responses.some(({ status }) => isFailure(status)))
    .map(({ responses }) => responses.map(({ status }) => describeStatus(status)).join(' → '))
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
