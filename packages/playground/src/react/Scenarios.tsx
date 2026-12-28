import type { Scenario } from '@ui-state-playground/contracts'
import { useState } from 'react'
import { useStore } from 'zustand'
import type { Session } from '../session.ts'
import { copyOf } from '../storage/ids.ts'
import type { Library } from '../storage/library.ts'

type ScenariosProps = {
  session: Session
  library: Library
  onEdit: () => void
  onImport: () => void
  onShare: () => void
}

/** Chooses the scenario that runs, and manages it. */
export function Scenarios({ session, library, onEdit, onImport, onShare }: ScenariosProps) {
  const { scenario, drafts, applying } = useStore(session.store)
  const { status, unsaved, hidden, note } = useStore(library.store)
  // Tied to one scenario, so choosing another one closes the question.
  const [asking, setAsking] = useState<{ what: 'rename' | 'remove'; id: string } | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const own = !session.isPreset(scenario.id)
  const open = asking?.id === scenario.id ? asking.what : null

  const isUnsaved = ({ id }: Scenario) => unsaved.some((item) => item.id === id)
  const groups = [
    ['Đã lưu trên trình duyệt này', drafts.filter((item) => !isUnsaved(item))],
    ['Chưa lưu, chỉ có trong tab này', drafts.filter(isUnsaved)],
  ] as const

  async function work(task: () => Promise<unknown>) {
    setBusy(true)
    await task()
    setBusy(false)
    setAsking(null)
  }

  return (
    <section>
      <div className="row">
        <label>
          Kịch bản
          <select value={scenario.id} onChange={(event) => session.apply(event.target.value)}>
            {session.presets.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
            {groups.map(
              ([label, items]) =>
                items.length > 0 && (
                  <optgroup key={label} label={label}>
                    {items.map(({ id, name }) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </optgroup>
                ),
            )}
          </select>
        </label>
        <button type="button" onClick={() => session.apply(scenario.id)}>
          Chạy lại
        </button>
      </div>
      <p className="muted">
        Mã: <code data-testid="preset">{scenario.id}</code>{' '}
        <span role="status">{applying && 'đang tải dữ liệu…'}</span>
      </p>
      <div className="row">
        <button data-focus="edit" type="button" onClick={onEdit}>
          Sửa
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            work(async () => {
              const current = session.find(scenario.id) ?? scenario
              const { id } = await library.save(copyOf(current, 'copy', '(bản sao)'))
              session.apply(id)
            })
          }
        >
          Nhân bản
        </button>
        {own && (
          <>
            <button
              type="button"
              aria-expanded={open === 'rename'}
              onClick={() => {
                setName(scenario.name)
                setAsking(open === 'rename' ? null : { what: 'rename', id: scenario.id })
              }}
            >
              Đổi tên
            </button>
            <button
              type="button"
              aria-expanded={open === 'remove'}
              onClick={() =>
                setAsking(open === 'remove' ? null : { what: 'remove', id: scenario.id })
              }
            >
              Xóa
            </button>
          </>
        )}
        <button type="button" data-focus="share-open" onClick={onShare}>
          Chia sẻ
        </button>
        <button type="button" data-focus="import-open" onClick={onImport}>
          Nhập file
        </button>
      </div>

      {open === 'rename' && (
        <form
          className="proposal"
          onSubmit={(event) => {
            event.preventDefault()
            work(() => library.rename(scenario.id, name.trim()))
          }}
        >
          <div className="row">
            <label>
              Tên mới
              <input
                // biome-ignore lint/a11y/noAutofocus: opened by the button right before it.
                autoFocus
                value={name}
                maxLength={120}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <button type="submit" className="primary" disabled={busy || !name.trim()}>
              Lưu tên
            </button>
          </div>
        </form>
      )}
      {open === 'remove' && (
        <div className="proposal">
          <p>
            Xóa hẳn <b>{scenario.name}</b>? Không lấy lại được, trừ khi bạn đã tải file. Tab này sẽ
            chuyển sang <b>{session.presets[0].name}</b>.
          </p>
          <div className="row">
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => work(() => library.remove(scenario.id))}
            >
              Xóa hẳn
            </button>
            <button type="button" onClick={() => setAsking(null)}>
              Giữ lại
            </button>
          </div>
        </div>
      )}

      {(status === 'failed' || unsaved.length > 0) && (
        <div role="status" className="note">
          <p>
            {status === 'failed'
              ? 'Trình duyệt không cho lưu. Kịch bản mới chỉ nằm trong tab này và mất khi đóng tab.'
              : `Có ${unsaved.length} kịch bản chưa lưu, sẽ mất khi đóng tab.`}{' '}
            Bấm <b>Chia sẻ</b> để tải file.
          </p>
          {unsaved.length > 0 && (
            <button type="button" disabled={busy} onClick={() => work(library.saveAll)}>
              Thử lưu lại
            </button>
          )}
        </div>
      )}
      {note && (
        <p role="status" className="note">
          {note}
        </p>
      )}
      {hidden > 0 && (
        <p className="muted">
          Có {hidden} kịch bản đã lưu không hợp với bản app này nên không hiện. Dữ liệu vẫn còn.
        </p>
      )}
    </section>
  )
}
