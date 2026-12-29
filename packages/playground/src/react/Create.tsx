import type { Scenario } from '@ui-state-playground/contracts'
import { useState } from 'react'
import { fullNameOf, labelOf } from '../endpoints.ts'
import type { Session } from '../session.ts'
import { isSame } from '../storage/ids.ts'
import type { Library } from '../storage/library.ts'
import { originOf, variantOf, VARIANTS, type Variant } from '../storage/variants.ts'
import { Field } from './Field.tsx'

const ABOUT: Record<Variant, string> = {
  empty: 'Mọi danh sách không có dòng nào.',
  slow: 'Mọi API trả lời sau 3 giây.',
  offline: 'Mọi API mất kết nối, app không nhận được mã nào.',
  error: 'Mọi API đều lỗi, thử lại vẫn lỗi.',
  retry: 'Mỗi API lỗi ở lần gọi đầu, lần sau thì được.',
  forbidden: 'Mọi API từ chối người dùng.',
}
const ABOUT_ONE: Record<Variant, string> = {
  empty: 'API này trả lời là không có dòng nào.',
  slow: 'API này trả lời sau 3 giây.',
  offline: 'API này mất kết nối, app không nhận được mã nào.',
  error: 'API này luôn lỗi, thử lại vẫn lỗi.',
  retry: 'API này lỗi ở lần gọi đầu, lần sau thì được.',
  forbidden: 'API này từ chối người dùng.',
}

type CreateProps = {
  session: Session
  library: Library
  /** Opens the editor with a copy of that scenario. */
  onWrite: (source: Scenario) => void
  /** The new scenario is saved and running. */
  onCreated: () => void
  onClose: () => void
}

/** Makes a scenario from another one: a common situation in one click, or written by hand. */
export function Create({ session, library, onWrite, onCreated, onClose }: CreateProps) {
  const { scenario, drafts } = session.store.getState()
  const all = [...session.presets, ...drafts]
  const { endpoints } = session
  const aliases = Object.keys(endpoints)
  const [sourceId, setSourceId] = useState(() => originOf(scenario, session.find, aliases).id)
  const [chosen, setChosen] = useState('')
  const [busy, setBusy] = useState(false)
  const source = session.find(sourceId) ?? session.presets[0]
  // Others are not answered by this scenario, so there is nothing to change.
  const answered = aliases.filter((alias) => source.rules.some((rule) => rule.endpoint === alias))
  const only = answered.includes(chosen)
    ? { alias: chosen, label: labelOf(endpoints, chosen) }
    : undefined

  async function run(made: Scenario) {
    setBusy(true)
    const existing = session.find(made.id)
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

      <ul className="list">
        <li className="active">
          <button type="button" className="pick" disabled={busy} onClick={() => onWrite(source)}>
            <span className="name">
              Tự soạn
              <span className="about">Đặt tên, chọn từng API trả về gì và sửa dữ liệu.</span>
            </span>
          </button>
        </li>
      </ul>
      <h3>Hoặc chọn mẫu, lưu và chạy ngay</h3>
      <Field label="Áp dụng mẫu cho">
        {(props) => (
          <select
            {...props}
            value={only?.alias ?? ''}
            onChange={({ target }) => setChosen(target.value)}
          >
            <option value="">Mọi API</option>
            {answered.map((alias) => (
              <option key={alias} value={alias}>
                Chỉ {fullNameOf(endpoints, alias)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <ul className="list">
        {(Object.keys(VARIANTS) as Variant[]).map((kind) => {
          const made = variantOf(source, kind, only)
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
                    {made
                      ? (only ? ABOUT_ONE : ABOUT)[kind]
                      : 'Không có danh sách nào để làm rỗng.'}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" onClick={onClose}>
        Đóng
      </button>
    </section>
  )
}
