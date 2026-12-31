import type { Scenario } from '@ui-state-playground/contracts'
import { labelOf } from '../endpoints.ts'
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
  isOn: (kind: Variant, made: Scenario) => boolean
  /** What another click on the one that is on does. */
  undo: string
  onPick: (kind: Variant, made: Scenario, wasOn: boolean) => void
}

/** What one API can answer, each in one click. */
export function Situations({ session, source, alias, isOn, undo, onPick }: SituationsProps) {
  const { api, endpoints, complete } = session
  const label = labelOf(endpoints, alias)
  const whole = complete(source, [alias])
  const made = KINDS.flatMap((kind) => {
    const scenario = variantOf(whole, kind, api, { alias, label })
    return scenario ? [{ kind, scenario, on: isOn(kind, scenario) }] : []
  })
  return (
    <div role="group" aria-label={label} className="situations">
      <h3 title={alias}>{label}</h3>
      {made.length > 0 ? (
        <div className="row chips">
          {made.map(({ kind, scenario, on }) => (
            <button
              key={kind}
              type="button"
              title={on ? undo : VARIANTS[kind]}
              aria-pressed={on}
              onClick={() => onPick(kind, scenario, on)}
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
