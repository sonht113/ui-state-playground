import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import type { Bridge } from '../bridge/bridge.ts'
import type { Session } from '../session.ts'
import { Connection } from './Connection.tsx'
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
  /** Moves the panel to that corner of the window. */
  onSide: (side: Side) => void
}

export function Panel({ session, bridge, bridgePort, blockedWorker, onSide }: PanelProps) {
  const { proposal } = useStore(bridge.store)
  const { scenario, applying, log } = useStore(session.store)
  const blocked = useStore(blockedWorker)
  const [open, setOpen] = useState(() => sessionStorage.getItem(OPEN_KEY) === '1')
  const [side, setSide] = useState<Side>(() =>
    sessionStorage.getItem(SIDE_KEY) === 'left' ? 'left' : 'right',
  )
  const launcher = useRef<HTMLButtonElement>(null)
  const collapse = useRef<HTMLButtonElement>(null)
  const proposed = session.scenarios.find(({ id }) => id === proposal?.preset)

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
        <section>
          <div className="row">
            <label>
              Kịch bản
              <select value={scenario.id} onChange={(event) => session.apply(event.target.value)}>
                {session.scenarios.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" onClick={() => session.apply(scenario.id)}>
              Chạy lại
            </button>
          </div>
          <span className="muted">
            Mã: <code data-testid="preset">{scenario.id}</code>{' '}
            <span role="status">{applying && 'đang tải dữ liệu…'}</span>
          </span>
        </section>
        {blocked && (
          <p role="status" className="note">
            Đã chặn app đăng ký service worker <code>{blocked}</code>, vì nó sẽ làm request đi tới
            API thật.
          </p>
        )}
        <Log entries={log} />
        <Connection bridge={bridge} bridgePort={bridgePort} />
      </div>
    </aside>
  )
}
