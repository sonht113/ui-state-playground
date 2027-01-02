import type { Scenario } from '@ui-state-playground/contracts'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { queryChoices, rowChoices } from '../limits.ts'
import { apisOn, changedApis, type Pages } from '../pages.ts'
import type { Session } from '../session.ts'
import { copyOf } from '../storage/ids.ts'
import type { Library } from '../storage/library.ts'
import { describeHint, describeTags } from './describe.ts'
import { Fold } from './Fold.tsx'
import { ForPage } from './ForPage.tsx'
import { Hint } from './Hint.tsx'
import { Icon } from './Icon.tsx'

type ScenariosProps = {
  /** The app sent API requests before the mock started. */
  leaked: boolean
  session: Session
  library: Library
  pages: Pages
  onEdit: () => void
  onImport: () => void
  onCreate: () => void
  onShare: () => void
}

/** Chooses the scenario that runs, and manages it. */
export function Scenarios({
  leaked,
  session,
  library,
  pages,
  onCreate,
  onEdit,
  onImport,
  onShare,
}: ScenariosProps) {
  const { scenario, isTrial, drafts, applying } = useStore(session.store)
  const { status, unsaved, hidden, note } = useStore(library.store)
  // Tied to one scenario, so choosing another one closes it.
  const [asking, setAsking] = useState<{ what: 'more' | 'rename' | 'remove'; id: string } | null>(
    null,
  )
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useRef<HTMLElement>(null)
  const hintId = useId()
  // The button that was pressed goes away together with the scenario it belongs to.
  const moveFocus = useRef(false)
  const visited = useStore(pages.store)
  // Until the app calls something, the group for the page is a guess that takes more room.
  const isLoading = !Object.keys(visited.calls).length
  const atStart = useRef(scenario.id)
  // A scenario made just now is at the end of the list.
  // Runs again for another scenario, and once it runs: its labels may then need one more line.
  useEffect(() => {
    if (isLoading && scenario.id === atStart.current) return
    const active = list.current?.querySelector('.active')
    active?.scrollIntoView({ block: 'nearest' })
    if (moveFocus.current) active?.querySelector<HTMLElement>('.pick')?.focus()
    moveFocus.current = false
  }, [scenario.id, applying, isLoading])
  const own = !isTrial && !session.isPreset(scenario.id)
  const open = asking?.id === scenario.id ? asking.what : null
  const ask = (what: 'more' | 'rename' | 'remove') =>
    setAsking(open === what ? null : { what, id: scenario.id })
  const current = session.find(scenario.id) ?? scenario

  const apis = apisOn(visited, session.api)
  const { presets } = session
  // Compares all rows, which is too much work for every request that is logged.
  const changes = useMemo(
    () =>
      new Map(
        [...presets, ...drafts].map((item) => [item, changedApis(item, presets[0])] as const),
      ),
    [presets, drafts],
  )
  /** Whether choosing it changes something on the open page, as far as that is known. */
  const fits = (item: Scenario) => {
    const changed = changes.get(item) ?? []
    if (item.id === scenario.id || !changed.length || !apis.all.size) return true
    return changed.some((alias) => apis.all.has(alias) || apis.shared.has(alias))
  }

  const isUnsaved = ({ id }: Scenario) => unsaved.some((item) => item.id === id)
  const groups = (items: (item: Scenario) => boolean) =>
    [
      ['Có sẵn trong app', presets.filter(items)],
      ['Đã lưu trên trình duyệt này', drafts.filter((item) => items(item) && !isUnsaved(item))],
      ['Chưa lưu, chỉ có trong tab này', drafts.filter((item) => items(item) && isUnsaved(item))],
    ] as const
  const others = [...presets, ...drafts].filter((item) => !fits(item)).length

  async function work(task: () => Promise<unknown>) {
    setBusy(true)
    await task()
    setBusy(false)
    setAsking(null)
  }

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
        {isTrial ? (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              work(async () => {
                const { id } = await library.save(scenario)
                moveFocus.current = true
                void session.apply(id)
              })
            }
          >
            Lưu
          </button>
        ) : (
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
        )}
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
                void session.apply(id)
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
            void work(() => library.rename(scenario.id, name.trim()))
          }}
        >
          <input
            aria-label="Tên mới"
            // eslint-disable-next-line jsx-a11y-x/no-autofocus -- opened by the button right before it.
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

  const show = (item: Scenario) => {
    const active = item.id === scenario.id
    const hint = active ? describeHint(item, session.endpoints) : undefined
    return (
      <li key={item.id} className={active ? 'active' : undefined}>
        <button
          type="button"
          className="pick"
          data-scenario={item.id}
          data-focus={active ? 'running' : undefined}
          aria-current={active || undefined}
          aria-describedby={hint && hintId}
          onClick={() => {
            // It moves out of the folded ones once it runs.
            moveFocus.current = !fits(item)
            void session.apply(item.id)
          }}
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
        <Hint id={hintId} text={hint} />
        {active && tools}
      </li>
    )
  }
  const showGroup = (label: string, items: readonly Scenario[]) =>
    items.length > 0 && (
      // Not a fieldset, which is for form fields.
      <div key={label} role="group" aria-label={label}>
        <h2>{label}</h2>
        <ul className="list">{items.map(show)}</ul>
      </div>
    )
  const showGroups = (items: (item: Scenario) => boolean) =>
    groups(items).map(([label, found]) => showGroup(label, found))

  return (
    <section ref={list}>
      <p className="muted intro">
        Bấm một kịch bản, app đổi theo ngay.{!leaked && ' API thật không bị gọi.'}
      </p>
      <div className="row starts">
        <button type="button" className="primary" data-focus="create-open" onClick={onCreate}>
          <Icon name="plus" />
          Tạo kịch bản
        </button>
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

      <ForPage
        session={session}
        running={scenario}
        page={visited.page}
        apis={apis}
        limitsOf={(alias) => [
          ...queryChoices(visited.queries[alias]),
          ...rowChoices(session.endpoints[alias]?.path ?? '', visited.rows),
        ]}
        onImport={onImport}
      />
      {isTrial && showGroup('Đang thử, chưa lưu', [scenario])}
      {showGroups(fits)}
      {others > 0 && (
        <Fold title={`Kịch bản cho màn hình khác (${others})`}>
          {showGroups((item) => !fits(item))}
        </Fold>
      )}
      {hidden > 0 && (
        <p className="muted">
          Có {hidden} kịch bản đã lưu không hợp với bản app này nên không hiện. Dữ liệu vẫn còn.
        </p>
      )}
    </section>
  )
}
