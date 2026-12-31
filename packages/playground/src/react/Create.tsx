import { SCENARIO_LIMITS, type Scenario } from '@ui-state-playground/contracts'
import { useState } from 'react'
import { fullNameOf, labelOf } from '../endpoints.ts'
import type { Session } from '../session.ts'
import { isSame } from '../storage/ids.ts'
import type { Library } from '../storage/library.ts'
import { originOf, variantOf, VARIANTS, type Variant } from '../storage/variants.ts'
import { Field } from './Field.tsx'
import { Icon } from './Icon.tsx'

const ABOUT: Record<Variant, string> = {
  empty: 'không có dòng nào.',
  slow: 'trả lời sau 3 giây.',
  offline: 'mất kết nối, app không nhận được mã nào.',
  error: 'luôn lỗi, thử lại vẫn lỗi.',
  retry: 'lỗi cho tới khi bạn bấm thử lại trong app.',
  forbidden: 'từ chối người dùng.',
  missing: 'báo không có dữ liệu này.',
}

type CreateProps = {
  session: Session
  library: Library
  /** Opens the editor with a copy of that scenario. */
  onWrite: (source: Scenario) => void
  /** The APIs that each page has called. */
  visited: Readonly<Record<string, readonly string[]>>
  /** The new scenario is saved and running. */
  onCreated: () => void
  onClose: () => void
}

/** Makes a scenario from another one: a common situation in one click, or written by hand. */
export function Create({ session, library, visited, onWrite, onCreated, onClose }: CreateProps) {
  const { scenario, drafts } = session.store.getState()
  const all = [...session.presets, ...drafts]
  const { api, endpoints } = session
  const aliases = Object.keys(endpoints)
  const [sourceId, setSourceId] = useState(() => originOf(scenario, session.find, aliases).id)
  const [chosen, setChosen] = useState('')
  const [busy, setBusy] = useState(false)
  const own = session.find(sourceId) ?? session.presets[0]
  // A large backend has more APIs than one scenario can hold. The app will not call most of them.
  const wide = aliases.length > SCENARIO_LIMITS.rules ? Object.values(visited).flat() : aliases
  const source = session.complete(own, chosen ? [...wide, chosen] : wide)
  // Others are not answered by this scenario, so there is nothing to change.
  const answered = aliases.filter((alias) => source.rules.some((rule) => rule.endpoint === alias))
  const only = answered.includes(chosen)
    ? { alias: chosen, label: labelOf(endpoints, chosen) }
    : undefined
  const spared = aliases.filter((alias) => endpoints[alias]?.essential)

  function describe(kind: Variant) {
    const subject = only ? 'API này' : kind === 'empty' ? 'Mọi danh sách' : 'Mọi API'
    return `${subject} ${ABOUT[kind]}`
  }

  async function run(made: Scenario) {
    setBusy(true)
    // Not `session.find`, which also knows the one that is only being tried.
    const existing = all.find((item) => item.id === made.id)
    const { id } = existing && isSame(existing, made) ? existing : await library.save(made)
    void session.apply(id)
    onCreated()
  }

  return (
    <section aria-label="Tạo kịch bản">
      <h2>Tạo kịch bản</h2>
      <Field label="Dựa trên dữ liệu và API của">
        {(props) => (
          <select
            {...props}
            data-focus="source"
            value={source.id}
            onChange={({ target }) => setSourceId(target.value)}
          >
            {all.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Áp dụng mẫu cho">
        {(props) => (
          <select
            {...props}
            value={only?.alias ?? ''}
            onChange={({ target }) => setChosen(target.value)}
          >
            <option value="">{spared.length ? 'Mọi API, trừ API thiết yếu' : 'Mọi API'}</option>
            {answered.map((alias) => (
              <option key={alias} value={alias}>
                Chỉ {fullNameOf(endpoints, alias)}
              </option>
            ))}
          </select>
        )}
      </Field>
      {!only && spared.length > 0 && (
        <p className="muted small">
          API thiết yếu vẫn chạy để app dùng được:{' '}
          {spared.map((alias) => labelOf(endpoints, alias)).join(', ')}. Muốn thử thì chọn riêng.
        </p>
      )}
      <h3>Chọn mẫu, lưu và chạy ngay</h3>
      <ul className="list">
        {(Object.keys(VARIANTS) as Variant[]).map((kind) => {
          const made = variantOf(source, kind, api, only)
          if (!made && kind === 'missing') return null
          return (
            <li key={kind}>
              <button
                type="button"
                className="pick"
                disabled={busy || !made}
                onClick={() => made && run(made)}
              >
                <span className="name">
                  {VARIANTS[kind]}
                  <span className="about">
                    {made ? describe(kind) : 'Không có danh sách nào để làm rỗng.'}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="actions row">
        <span className="muted">Không có mẫu bạn cần?</span>
        <button type="button" disabled={busy} onClick={() => onWrite(own)}>
          <Icon name="edit" />
          Tự soạn
        </button>
        <button type="button" onClick={onClose}>
          Đóng
        </button>
      </div>
    </section>
  )
}
