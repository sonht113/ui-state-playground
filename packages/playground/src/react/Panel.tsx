import type { Scenario } from '@ui-state-playground/contracts'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import type { BacklogConfig } from '../backlog.ts'
import type { Bridge } from '../bridge/bridge.ts'
import { toForm, type ScenarioForm } from '../editor/form.ts'
import { labelOf } from '../endpoints.ts'
import type { PeopleConfig } from '../fixtures/people.ts'
import type { Session } from '../session.ts'
import { copyOf, idFrom } from '../storage/ids.ts'
import type { Library } from '../storage/library.ts'
import { newReport } from '../storage/report.ts'
import { Connection } from './Connection.tsx'
import { Create } from './Create.tsx'
import { Editor } from './Editor.tsx'
import { Icon } from './Icon.tsx'
import { Import } from './Import.tsx'
import { Launcher, useLift } from './Launcher.tsx'
import { describeEntry, isGood, Log } from './Log.tsx'
import { Proposal } from './Proposal.tsx'
import { Resize, useSize } from './Resize.tsx'
import { Scenarios } from './Scenarios.tsx'
import { Share, type Sharing } from './Share.tsx'

const OPEN_KEY = 'playground:open'
const SIDE_KEY = 'playground:side'

export type Side = 'left' | 'right'
type Tab = 'scenarios' | 'log' | 'claude'

type View =
  | { name: 'main' }
  /** `base` is the saved version that the edit replaces. */
  | { name: 'edit'; form: ScenarioForm; initial: ScenarioForm; base?: Scenario; isNew?: boolean }
  | { name: 'create' }
  | { name: 'import' }
  | { name: 'share'; sharing: Sharing }

export type PanelProps = {
  session: Session
  library: Library
  bridge: Bridge
  bridgePort: number
  blockedWorker: StoreApi<string | null>
  /** Whether the app sent API requests before the mock started. */
  leaked: StoreApi<boolean>
  people?: PeopleConfig
  build: string
  backlog?: BacklogConfig
  /** Moves the panel to that corner of the window, or that many pixels above it. */
  onPlace: (side: Side, lift: number) => void
}

export function Panel(props: PanelProps) {
  const { session, library, bridge, bridgePort, blockedWorker, people, build, backlog, onPlace } =
    props
  const { proposal, connection } = useStore(bridge.store)
  const { scenario, log } = useStore(session.store)
  const blocked = useStore(blockedWorker)
  const leaked = useStore(props.leaked)
  const [open, setOpen] = useState(() => sessionStorage.getItem(OPEN_KEY) === '1')
  const [side, setSide] = useState<Side>(() =>
    sessionStorage.getItem(SIDE_KEY) === 'left' ? 'left' : 'right',
  )
  const [lift, setLift] = useLift()
  const [size, setSize] = useSize()
  // Kept here, so collapsing the panel does not lose what was typed.
  const [view, setView] = useState<View>({ name: 'main' })
  const [tab, setTab] = useState<Tab>('scenarios')
  const launcher = useRef<HTMLButtonElement>(null)
  const collapse = useRef<HTMLButtonElement>(null)
  const proposed = session.find(proposal?.preset)
  const latest = log.at(-1)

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
    // The open panel needs the height, so only the button is lifted.
    onPlace(side, open ? 0 : lift)
  }, [side, lift, open, onPlace])

  const root = useRef<HTMLElement>(null)
  const [focusOn, setFocusOn] = useState<string | null>(null)
  const show = (next: View, focus: string | null) => {
    setView(next)
    setFocusOn(focus)
  }
  const back = (focus: string) => show({ name: 'main' }, focus)

  function edit() {
    const current = session.find(scenario.id) ?? scenario
    const base = session.isPreset(current.id) ? undefined : current
    const draft = base ?? copyOf(current, 'edited', '(đã sửa)')
    const form = toForm(draft, draft.id)
    show({ name: 'edit', form, initial: form, base }, 'name')
  }

  const write = (source: Scenario) => {
    const form = { ...toForm(source, source.id), name: 'Kịch bản mới', hint: '' }
    show({ name: 'edit', form, initial: form, isNew: true }, 'name')
  }

  async function save(draft: Scenario, base?: Scenario) {
    show({ name: 'main' }, null)
    const { id } = await library.save(draft, base)
    void session.apply(id)
    // Not earlier: the buttons move to the scenario that was saved.
    setFocusOn('edit')
  }

  const isNew = view.name === 'edit' && !!view.isNew
  useEffect(() => {
    if (!focusOn) return
    const target = root.current?.querySelector<HTMLElement>(`[data-focus="${focusOn}"]`)
    target?.focus()
    // The suggested name is there to be replaced.
    if (isNew && target instanceof HTMLInputElement) target.select()
    setFocusOn(null)
  }, [focusOn, isNew])

  const waiting = proposal?.status === 'pending'
  useEffect(() => {
    if (waiting) setOpen(true)
  }, [waiting])

  if (!open) {
    return (
      <Launcher
        ref={launcher}
        name={scenario.name}
        lift={lift}
        onLift={setLift}
        onSide={setSide}
        onOpen={() => toggle(true)}
      />
    )
  }

  return (
    // eslint-disable-next-line jsx-a11y-x/no-noninteractive-element-interactions -- Escape closes it from anywhere inside.
    <aside
      ref={root}
      aria-label="Playground"
      className="panel"
      // Safari does not focus a button that is clicked. The panel gets the keys instead of the app.
      tabIndex={-1}
      style={{ '--width': `${size.width}px`, '--height': `${size.height}px` } as CSSProperties}
      onKeyDown={(event) => {
        if (event.key === 'Escape') toggle(false)
      }}
    >
      <Resize panel={root} side={side} size={size} onChange={setSize} />
      <div className="head">
        <span className="badge">Dữ liệu giả</span>
        {/* The panel may cover the very button that has to be tested. */}
        <button
          type="button"
          className="square"
          aria-label={side === 'left' ? 'Sang phải' : 'Sang trái'}
          title={side === 'left' ? 'Chuyển sang góc phải' : 'Chuyển sang góc trái'}
          onClick={() => setSide(side === 'left' ? 'right' : 'left')}
        >
          <Icon name={side === 'left' ? 'right' : 'left'} />
        </button>
        <button
          ref={collapse}
          type="button"
          className="square"
          aria-label="Thu gọn"
          title="Thu gọn (Esc)"
          aria-expanded={true}
          onClick={() => toggle(false)}
        >
          <Icon name="close" />
        </button>
      </div>
      {view.name === 'main' && (
        <nav className="tabs" aria-label="Các mục">
          <button
            type="button"
            aria-pressed={tab === 'scenarios'}
            onClick={() => setTab('scenarios')}
          >
            Kịch bản
          </button>
          <button type="button" aria-pressed={tab === 'log'} onClick={() => setTab('log')}>
            Nhật ký
            {log.length > 0 && <span className="count">{log.length}</span>}
          </button>
          <button type="button" aria-pressed={tab === 'claude'} onClick={() => setTab('claude')}>
            <span className={connection === 'paired' ? 'dot on' : 'dot'} />
            Claude
          </button>
        </nav>
      )}
      <div className="body">
        {proposal && proposed && (
          <Proposal
            scenario={proposed}
            status={proposal.status}
            endpoints={session.endpoints}
            onApprove={bridge.approve}
            onReject={bridge.reject}
          />
        )}
        {view.name === 'edit' && (
          <Editor
            form={view.form}
            initial={view.initial}
            onChange={(update) =>
              setView((old) => {
                if (old.name !== 'edit') return old
                return { ...old, form: typeof update === 'function' ? update(old.form) : update }
              })
            }
            endpoints={session.endpoints}
            people={people}
            sampleRow={(name) => session.presets.flatMap(({ fixtures }) => fixtures[name] ?? [])[0]}
            isNew={isNew}
            onApply={(draft) =>
              save(isNew ? { ...draft, id: idFrom(draft.name) } : draft, view.base)
            }
            onCancel={() => (isNew ? show({ name: 'create' }, 'source') : back('edit'))}
          />
        )}
        {view.name === 'create' && (
          <Create
            session={session}
            library={library}
            onWrite={write}
            onCreated={() => back('running')}
            onClose={() => back('create-open')}
          />
        )}
        {view.name === 'import' && (
          <Import
            session={session}
            library={library}
            endpoints={session.endpoints}
            onDone={() => back('import-open')}
          />
        )}
        {view.name === 'share' && (
          <Share
            sharing={view.sharing}
            endpoints={session.endpoints}
            backlog={backlog}
            onChange={(update) =>
              setView((old) => {
                if (old.name !== 'share') return old
                const sharing = typeof update === 'function' ? update(old.sharing) : update
                return { ...old, sharing }
              })
            }
            onDone={() => back('share-open')}
          />
        )}
        {view.name === 'main' && (
          <>
            {leaked && (
              <p role="status" className="error">
                App đã gọi API thật trước khi Playground bật. Báo dev import app sau khi{' '}
                <code>startPlayground</code> chạy xong.
              </p>
            )}
            {blocked && (
              <p role="status" className="note">
                Đã chặn app đăng ký service worker <code>{blocked}</code>, vì nó sẽ làm request đi
                tới API thật.
              </p>
            )}
            {tab === 'scenarios' && (
              <Scenarios
                leaked={leaked}
                session={session}
                library={library}
                onCreate={() => show({ name: 'create' }, 'source')}
                onEdit={edit}
                onImport={() => show({ name: 'import' }, null)}
                onShare={() => {
                  // Without the query, which may hold what a person typed.
                  const screen = `${location.origin}${location.pathname}`
                  const report = newReport(scenario, build, screen)
                  const project = backlog?.projects.length === 1 ? backlog.projects[0] : ''
                  const ticket = backlog?.projects.length
                    ? { title: scenario.name, project: project ?? '' }
                    : undefined
                  show({ name: 'share', sharing: { scenario, log, report, ticket } }, 'share')
                }}
              />
            )}
            {tab === 'log' && <Log entries={log} endpoints={session.endpoints} />}
            {tab === 'claude' && <Connection bridge={bridge} bridgePort={bridgePort} />}
          </>
        )}
      </div>
      {/* Also when empty: appearing later, it would cover the scenario that was scrolled to. */}
      {view.name === 'main' && tab === 'scenarios' && (
        <button type="button" className="latest" onClick={() => setTab('log')}>
          <span className="muted">{latest ? 'Vừa gọi' : 'App chưa gọi API nào'}</span>
          {latest && (
            <>
              <span className="api" title={latest.endpoint ?? undefined}>
                {latest.endpoint
                  ? labelOf(session.endpoints, latest.endpoint)
                  : 'API chưa khai báo'}
              </span>
              <span className={`tag ${isGood(latest) ? 'good' : 'bad'}`}>
                {latest.endpoint ? describeEntry(latest) : latest.status}
              </span>
            </>
          )}
        </button>
      )}
    </aside>
  )
}
