import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import type { Bridge } from '../bridge/bridge.ts'
import { type ScenarioForm, toForm } from '../editor/form.ts'
import type { PeopleConfig } from '../fixtures/people.ts'
import type { Session } from '../session.ts'
import { Connection } from './Connection.tsx'
import { Editor } from './Editor.tsx'
import { Log } from './Log.tsx'
import { Proposal } from './Proposal.tsx'

const OPEN_KEY = 'playground:open'
const SIDE_KEY = 'playground:side'

export type Side = 'left' | 'right'

export type PanelProps = {
  session: Session
  bridge: Bridge
  bridgePort: number
  blockedWorker: StoreApi<string | null>
  people?: PeopleConfig
  /** Moves the panel to that corner of the window. */
  onSide: (side: Side) => void
}

export function Panel(props: PanelProps) {
  const { session, bridge, bridgePort, blockedWorker, people, onSide } = props
  const { proposal } = useStore(bridge.store)
  const { scenario, drafts, note, applying, log } = useStore(session.store)
  const blocked = useStore(blockedWorker)
  const [open, setOpen] = useState(() => sessionStorage.getItem(OPEN_KEY) === '1')
  const [side, setSide] = useState<Side>(() =>
    sessionStorage.getItem(SIDE_KEY) === 'left' ? 'left' : 'right',
  )
  // Kept here, so collapsing the panel does not lose what was typed.
  const [form, setForm] = useState<ScenarioForm | null>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const collapse = useRef<HTMLButtonElement>(null)
  const proposed = session.find(proposal?.preset)

  // Focus follows only when the person opens or closes the panel themselves.
  const [moveFocus, setMoveFocus] = useState(false)
  const toggle = (next: boolean) => {
    setOpen(next)
    setMoveFocus(true)
  }
  useEffect(() => {
    sessionStorage.setItem(OPEN_KEY, open ? '1' : '0')
    if (!moveFocus) return
    const target = open ? collapse.current : launcher.current
    target?.focus()
    setMoveFocus(false)
  }, [open, moveFocus])

  useLayoutEffect(() => {
    sessionStorage.setItem(SIDE_KEY, side)
    onSide(side)
  }, [side, onSide])

  const root = useRef<HTMLElement>(null)
  const [focusOn, setFocusOn] = useState<'name' | 'edit' | null>(null)
  const showForm = (next: ScenarioForm | null) => {
    setForm(next)
    setFocusOn(next ? 'name' : 'edit')
  }
  useEffect(() => {
    if (!focusOn) return
    root.current?.querySelector<HTMLElement>(`[data-focus="${focusOn}"]`)?.focus()
    setFocusOn(null)
  }, [focusOn])

  const waiting = proposal?.status === 'pending'
  useEffect(() => {
    if (waiting) setOpen(true)
  }, [waiting])

  if (!open) {
    return (
      <button
        ref={launcher}
        type="button"
        className="launcher"
        aria-expanded={false}
        onClick={() => toggle(true)}
      >
        <span className="badge">MOCK ĐANG BẬT</span>
        <span>{scenario.name}</span>
      </button>
    )
  }

  return (
    <aside
      ref={root}
      aria-label="Playground"
      className="panel"
      onKeyDown={(event) => {
        if (event.key === 'Escape') toggle(false)
      }}
    >
      <div className="head">
        <span className="badge">MOCK ĐANG BẬT</span>
        {/* The panel may cover the very button that has to be tested. */}
        <button type="button" onClick={() => setSide(side === 'left' ? 'right' : 'left')}>
          {side === 'left' ? 'Sang phải' : 'Sang trái'}
        </button>
        <button ref={collapse} type="button" aria-expanded={true} onClick={() => toggle(false)}>
          Thu gọn
        </button>
      </div>
      <div className="body">
        {proposal && proposed && (
          <Proposal
            scenario={proposed}
            status={proposal.status}
            onApprove={bridge.approve}
            onReject={bridge.reject}
          />
        )}
        {form ? (
          <Editor
            form={form}
            onChange={(update) =>
              setForm((old) => old && (typeof update === 'function' ? update(old) : update))
            }
            endpoints={session.endpoints}
            people={people}
            onApply={(draft) => {
              session.applyDraft(draft)
              showForm(null)
            }}
            onCancel={() => showForm(null)}
          />
        ) : (
          <>
            <section>
              <div className="row">
                <label>
                  Kịch bản
                  <select
                    value={scenario.id}
                    onChange={(event) => session.apply(event.target.value)}
                  >
                    {session.presets.map(({ id, name }) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                    {drafts.length > 0 && (
                      <optgroup label="Bản nháp trong tab này">
                        {drafts.map(({ id, name }) => (
                          <option key={id} value={id}>
                            {name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>
                <button type="button" onClick={() => session.apply(scenario.id)}>
                  Chạy lại
                </button>
                <button
                  data-focus="edit"
                  type="button"
                  onClick={() => {
                    const id = session.draftId(scenario)
                    const copied = id !== scenario.id
                    const name = copied ? `${scenario.name.slice(0, 110)} (đã sửa)` : scenario.name
                    showForm(toForm({ ...scenario, name }, id))
                  }}
                >
                  Sửa
                </button>
              </div>
              <span className="muted">
                Mã: <code data-testid="preset">{scenario.id}</code>{' '}
                <span role="status">{applying && 'đang tải dữ liệu…'}</span>
              </span>
            </section>
            {note && (
              <p role="status" className="note">
                {note}
              </p>
            )}
            {blocked && (
              <p role="status" className="note">
                Đã chặn app đăng ký service worker <code>{blocked}</code>, vì nó sẽ làm request đi
                tới API thật.
              </p>
            )}
            <Log entries={log} />
            <Connection bridge={bridge} bridgePort={bridgePort} />
          </>
        )}
      </div>
    </aside>
  )
}
