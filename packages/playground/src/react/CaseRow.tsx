import type { ReactNode } from 'react'
import type { CasePlan } from '../cases/compile.ts'
import { readOutcomes } from '../cases/outcome.ts'
import type { TestCase } from '../cases/parse.ts'
import { isFailure } from '../status.ts'
import type { CaseResult } from '../storage/files.ts'
import { Icon } from './Icon.tsx'

type Tone = '' | 'good' | 'bad' | 'slow'

export function toneOf(text: string): Tone {
  const outcomes = readOutcomes(text) ?? []
  if (outcomes.some(({ status }) => status !== undefined && isFailure(status))) return 'bad'
  if (outcomes.some(({ delayMs }) => delayMs)) return 'slow'
  return outcomes.some(({ rows }) => rows) ? 'good' : ''
}

/** A few words that tell test cases apart, or say why one cannot run. */
function tagsOf({ state, missing, apis }: CasePlan): { text: string; tone: Tone }[] {
  if (state === 'real') return [{ text: 'cần API thật', tone: '' }]
  if (state === 'blocked')
    return [{ text: missing.length ? 'thiếu API' : 'chưa chạy được', tone: 'slow' }]
  if (state === 'open') return [{ text: 'chưa rõ API', tone: '' }]
  const texts = [...new Set(apis.map(({ text }) => text || 'thành công'))]
  return texts
    .slice(0, 2)
    .map((text) => ({ text: text.replace(/ rồi thành công$/i, ' rồi được'), tone: toneOf(text) }))
}

const RESULTS = { passed: 'Đạt', failed: 'Không đạt' } as const

export function Mark({ result }: { result?: CaseResult }) {
  if (!result) return <span className="mark" role="img" aria-label="Chưa có kết quả" />
  const { status } = result
  return (
    <span className={`mark ${status}`} role="img" aria-label={RESULTS[status]}>
      <Icon name={status === 'passed' ? 'check' : 'cross'} />
    </span>
  )
}

type CaseLineProps = { test: TestCase; plan: CasePlan; tag?: string; children?: ReactNode }

/** What the rows of all lists of test cases have in common. `children` comes first. */
export const CaseLine = ({ test: { code, title }, plan, tag, children }: CaseLineProps) => (
  <>
    {children}
    <span className="name">
      {code && <span className="code">{code}</span>} {title}
    </span>
    <span className="tags">
      {tag && <span className="tag">{tag}</span>}
      {tagsOf(plan).map(({ text, tone }) => (
        <span key={text} className={`tag ${tone}`}>
          {text}
        </span>
      ))}
    </span>
  </>
)
