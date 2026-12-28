import type { Scenario } from '@ui-state-playground/contracts'
import { useEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import type { Session } from '../session.ts'
import { copyOf, isSame } from '../storage/ids.ts'
import type { Library } from '../storage/library.ts'
import { originOf, VARIANTS, type Variant, variantOf } from '../storage/variants.ts'
import { describeTags } from './describe.ts'
import { Icon } from './Icon.tsx'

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
  // Tied to one scenario, so choosing another one closes it.
  const [asking, setAsking] = useState<{ what: 'more' | 'rename' | 'remove'; id: string } | null>(
    null,
  )
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useRef<HTMLElement>(null)
  // The button that was pressed goes away together with the scenario it belongs to.
  const moveFocus = useRef(false)
  // A scenario made just now is at the end of the list.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs again for another scenario.
  useEffect(() => {
    const active = list.current?.querySelector('.active')
    active?.scrollIntoView({ block: 'nearest' })
    if (moveFocus.current) active?.querySelector<HTMLElement>('.pick')?.focus()
    moveFocus.current = false
  }, [scenario.id])
  const own = !session.isPreset(scenario.id)
  const open = asking?.id === scenario.id ? asking.what : null
  const ask = (what: 'more' | 'rename' | 'remove') =>
    setAsking(open === what ? null : { what, id: scenario.id })
  const current = session.find(scenario.id) ?? scenario
  const origin = originOf(current, session.find)

  const isUnsaved = ({ id }: Scenario) => unsaved.some((item) => item.id === id)
  const groups = [
    ['Có sẵn trong app', session.presets],
    ['Đã lưu trên trình duyệt này', drafts.filter((item) => !isUnsaved(item))],
    ['Chưa lưu, chỉ có trong tab này', drafts.filter(isUnsaved)],
  ] as const

  async function work(task: () => Promise<unknown>) {
    setBusy(true)
    await task()
    setBusy(false)
    setAsking(null)
  }
  const saveAndRun = (made: Scenario) =>
    work(async () => {
      const existing = session.find(made.id)
      const { id } = existing && isSame(existing, made) ? existing : await library.save(made)
      session.apply(id)
    })

  const tools = (
    <div className="tools">
      <div className="row">
        <button type="button" className="soft" onClick={() => session.apply(scenario.id)}>
          <Icon name="play" />
          Chạy lại
        </button>
        <button data-focus="edit" type="button" onClick={onEdit}>
          <Icon name="edit" />
          Sửa
        </button>
        <button type="button" data-focus="share-open" onClick={onShare}>
          <Icon name="share" />
          Chia sẻ
        </button>
        <button
          type="button"
          className="square"
          aria-label="Thao tác khác"
          title="Thao tác khác"
          aria-expanded={open !== null}
          onClick={() => (open ? setAsking(null) : ask('more'))}
        >
          <Icon name="more" />
        </button>
      </div>
      {open && (
        <div className="row more">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              work(async () => {
                const { id } = await library.save(copyOf(current, 'copy', '(bản sao)'))
                moveFocus.current = true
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
                  ask('rename')
                }}
              >
                Đổi tên
              </button>
              <button
                type="button"
                className="danger"
                aria-expanded={open === 'remove'}
                onClick={() => ask('remove')}
              >
                Xóa
              </button>
            </>
          )}
          <span className="muted small">
            Mã: <code>{scenario.id}</code>
          </span>
        </div>
      )}
      {open === 'rename' && (
        <form
          className="row"
          onSubmit={(event) => {
            event.preventDefault()
            work(() => library.rename(scenario.id, name.trim()))
          }}
        >
          <input
            aria-label="Tên mới"
            // biome-ignore lint/a11y/noAutofocus: opened by the button right before it.
            autoFocus
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
          />
          <button type="submit" className="primary" disabled={busy || !name.trim()}>
            Lưu tên
          </button>
        </form>
      )}
      {open === 'remove' && (
        <div>
          <p>
            Xóa hẳn <b>{scenario.name}</b>? Không lấy lại được, trừ khi bạn đã tải file. Tab này sẽ
            chuyển sang <b>{session.presets[0].name}</b>.
          </p>
          <div className="row">
            <button
              type="button"
              className="primary danger"
              disabled={busy}
              onClick={() =>
                work(() => {
                  moveFocus.current = true
                  return library.remove(scenario.id)
                })
              }
            >
              Xóa hẳn
            </button>
            <button type="button" onClick={() => setAsking(null)}>
              Giữ lại
            </button>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <section ref={list}>
      <div className="intro">
        <p className="muted">Bấm một kịch bản, app đổi theo ngay. API thật không bị gọi.</p>
        <button type="button" data-focus="import-open" onClick={onImport}>
          <Icon name="import" />
          Nhập file
        </button>
      </div>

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

      {groups.map(
        ([label, items]) =>
          items.length > 0 && (
            // biome-ignore lint/a11y/useSemanticElements: a fieldset is for form fields.
            <div key={label} role="group" aria-label={label}>
              {/* With one group there is nothing to tell apart. */}
              {drafts.length > 0 && <h2>{label}</h2>}
              <ul className="list">
                {items.map((item) => {
                  const active = item.id === scenario.id
                  return (
                    <li key={item.id} className={active ? 'active' : undefined}>
                      <button
                        type="button"
                        className="pick"
                        data-scenario={item.id}
                        aria-current={active || undefined}
                        onClick={() => session.apply(item.id)}
                      >
                        <span className="radio" />
                        <span className="name">{item.name}</span>
                        <span className="tags">
                          {active && applying ? (
                            <span className="tag">đang đổi…</span>
                          ) : (
                            describeTags(item).map(({ text, tone }) => (
                              <span key={text} className={`tag ${tone}`}>
                                {text}
                              </span>
                            ))
                          )}
                        </span>
                      </button>
                      {active && tools}
                    </li>
                  )
                })}
              </ul>
            </div>
          ),
      )}
      {hidden > 0 && (
        <p className="muted">
          Có {hidden} kịch bản đã lưu không hợp với bản app này nên không hiện. Dữ liệu vẫn còn.
        </p>
      )}

      <h2>Tạo nhanh từ “{origin.name}”</h2>
      <div className="row chips">
        {(Object.keys(VARIANTS) as Variant[]).map((kind) => {
          const made = variantOf(origin, kind)
          return (
            <button
              key={kind}
              type="button"
              disabled={busy || !made}
              onClick={() => made && saveAndRun(made)}
            >
              {VARIANTS[kind]}
            </button>
          )
        })}
      </div>
    </section>
  )
}
