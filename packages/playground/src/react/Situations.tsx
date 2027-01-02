import type { Scenario } from '@ui-state-playground/contracts'
import { useState } from 'react'
import { labelOf } from '../endpoints.ts'
import { describeLimits, limitsOf } from '../limits.ts'
import type { Session } from '../session.ts'
import { variantOf, VARIANTS, type Variant } from '../storage/variants.ts'

/** Short, because every API has a row of them. */
const NAMES: Record<Variant, string> = {
  empty: 'Rỗng',
  slow: 'Chậm 3 giây',
  offline: 'Mất mạng',
  error: 'Lỗi 500',
  retry: 'Lỗi rồi được',
  forbidden: 'Không có quyền',
  missing: 'Không tìm thấy',
}
const KINDS = Object.keys(NAMES) as Variant[]

type SituationsProps = {
  session: Session
  /** What the situations are made from. */
  source: Scenario
  alias: string
  /** What a situation may be limited to, such as `page=2` or `:id=42`. */
  limits?: readonly string[]
  /** The one of them to start with. */
  initial?: string
  isOn: (kind: Variant, made: Scenario, limit: string) => boolean
  /** What another click on the one that is on does. */
  undo: string
  onPick: (kind: Variant, made: Scenario, wasOn: boolean, limit: string) => void
}

/** What one API can answer, each in one click. */
export function Situations(props: SituationsProps) {
  const { session, source, alias, limits = [], initial = '', isOn, undo, onPick } = props
  const { api, endpoints, complete } = session
  const [chosen, setChosen] = useState(initial)
  const label = labelOf(endpoints, alias)
  const whole = complete(source, [alias])
  const only = { alias, label, ...(chosen && { limits: limitsOf(chosen) }) }
  const made = KINDS.flatMap((kind) => {
    const scenario = variantOf(whole, kind, api, only)
    return scenario ? [{ kind, scenario, on: isOn(kind, scenario, chosen) }] : []
  })
  // Chosen before, and maybe too long ago to be among the last ones.
  const choices = chosen && !limits.includes(chosen) ? [...limits, chosen] : limits
  return (
    <div role="group" aria-label={label} className="situations">
      <div className="top">
        <h3 title={alias}>{label}</h3>
        {choices.length > 0 && (
          <select
            aria-label={`Áp dụng cho, ${label}`}
            title="Tình huống bên dưới áp dụng cho lần gọi nào"
            value={chosen}
            onChange={({ target }) => setChosen(target.value)}
          >
            <option value="">Mọi lần gọi</option>
            {choices.map((text) => (
              <option key={text} value={text}>
                Chỉ {describeLimits(limitsOf(text))}
              </option>
            ))}
          </select>
        )}
      </div>
      {made.length > 0 ? (
        <div className="row chips">
          {made.map(({ kind, scenario, on }) => (
            <button
              key={kind}
              type="button"
              title={on ? undo : VARIANTS[kind]}
              aria-pressed={on}
              onClick={() => onPick(kind, scenario, on, chosen)}
            >
              {NAMES[kind]}
            </button>
          ))}
        </div>
      ) : (
        <p className="muted small">Kịch bản “{source.name}” không có API này.</p>
      )}
    </div>
  )
}
