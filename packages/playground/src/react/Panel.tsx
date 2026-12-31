import type { Scenario } from '@ui-state-playground/contracts'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import type { BacklogConfig } from '../backlog.ts'
import type { Bridge } from '../bridge/bridge.ts'
import { takeNotice } from '../browser/notice.ts'
import { turn } from '../browser/power.ts'
import { scenarioIdOf } from '../cases/compile.ts'
import { toForm, type ScenarioForm } from '../editor/form.ts'
import { labelOf } from '../endpoints.ts'
import type { PeopleConfig } from '../fixtures/people.ts'
import { apisOn, type Pages } from '../pages.ts'
import type { Session } from '../session.ts'
import type { CaseItem, Files } from '../storage/files.ts'
import { copyOf, idFrom } from '../storage/ids.ts'
import type { Library } from '../storage/library.ts'
import { newReport } from '../storage/report.ts'
import { AddCases, NO_CASES } from './AddCases.tsx'
import { Cases } from './Cases.tsx'
import { Connection } from './Connection.tsx'
import { Create } from './Create.tsx'
import { Editor } from './Editor.tsx'
import { Icon } from './Icon.tsx'
import { Import } from './Import.tsx'
import { Launcher, usePlace, type OnPlace } from './Launcher.tsx'
import { describeEntry, isGood, Log } from './Log.tsx'
import { Proposal } from './Proposal.tsx'
import { Resize, useSize } from './Resize.tsx'
import { Scenarios } from './Scenarios.tsx'
import { Share, type Sharing } from './Share.tsx'

export const OPEN_KEY = 'playground:open'

const TABS = ['scenarios', 'cases', 'log', 'claude'] as const
type Tab = (typeof TABS)[number]
/** Both are kept over a reload, which opens the page of a test case. */
const TAB_KEY = 'playground:tab'
const CASE_KEY = 'playground:case'
const savedTab = () =>
  TABS.find((name) => name === sessionStorage.getItem(TAB_KEY)) ?? ('scenarios' as const)

type View =
  | { name: 'main' }
  /** `base` is the saved version that the edit replaces. */
  | {
      name: 'edit'
      form: ScenarioForm
      initial: ScenarioForm
      base?: Scenario
      isNew?: boolean
      /** The test case that the scenario belongs to. */
      caseKey?: string
    }
  | { name: 'create' }
  | { name: 'import' }
  | { name: 'cases' }
  | { name: 'share'; sharing: Sharing }

export type PanelProps = {
  session: Session
  library: Library
  files: Files
  pages: Pages
  bridge: Bridge
  bridgePort: number
  blockedWorker: StoreApi<string | null>
  /** Whether the app sent API requests before the mock started. */
  leaked: StoreApi<boolean>
  people?: PeopleConfig
  build: string
  backlog?: BacklogConfig
  /** The path the app is served under. */
  base: string
  onPlace: OnPlace
}

export function Panel(props: PanelProps) {
  const { session, library, files, pages, bridge, bridgePort, blockedWorker, people } = props
  const { build, backlog, base, onPlace } = props
  const { proposal, connection } = useStore(bridge.store)
  const { scenario, isTrial, log } = useStore(session.store)
  const blocked = useStore(blockedWorker)
  const leaked = useStore(props.leaked)
  const [open, setOpen] = useState(() => sessionStorage.getItem(OPEN_KEY) === '1')
  const place = usePlace()
  const { side, lift, setSide } = place
  const [size, setSize] = useSize()
  // Kept here, so collapsing the panel does not lose what was typed.
  const [view, setView] = useState<View>({ name: 'main' })
  const [tab, setTab] = useState<Tab>(savedTab)
  const [openCase, setOpenCase] = useState(() => sessionStorage.getItem(CASE_KEY))
  const [casesDraft, setCasesDraft] = useState(NO_CASES)
  const [notice, setNotice] = useState(takeNotice)
  useEffect(() => sessionStorage.setItem(TAB_KEY, tab), [tab])
  useEffect(() => {
    if (openCase) sessionStorage.setItem(CASE_KEY, openCase)
    else sessionStorage.removeItem(CASE_KEY)
  }, [openCase])
  const { cases } = useStore(files.store)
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
    const base = isTrial || session.isPreset(current.id) ? undefined : current
    const draft = base ?? copyOf(current, 'edited', '(đã sửa)')
    const form = toForm(withPage(draft), draft.id)
    show({ name: 'edit', form, initial: form, base }, 'name')
  }

  /** With the APIs of the open page, which a file may answer for so far. */
  const withPage = (source: Scenario) =>
    session.complete(source, apisOn(pages.store.getState(), session.api).all)

  const share = (test?: CaseItem) => {
    // Without the query, which may hold what a person typed.
    const screen = `${location.origin}${location.pathname}`
    const report = newReport(scenario, build, screen, test)
    const project = backlog?.projects.length === 1 ? backlog.projects[0] : ''
    const ticket = backlog?.projects.length
      ? { title: scenario.name, project: project ?? '' }
      : undefined
    show({ name: 'share', sharing: { scenario, log, report, ticket } }, 'share')
  }

  const write = (source: Scenario) => {
    const form = { ...toForm(withPage(source), source.id), name: 'Kịch bản mới', hint: '' }
    show({ name: 'edit', form, initial: form, isNew: true }, 'name')
  }

  async function save(draft: Scenario, base?: Scenario, caseKey?: string) {
    show({ name: 'main' }, null)
    if (caseKey) {
      await files.writeScenario(caseKey, draft)
      void session.tryOut({ ...draft, id: scenarioIdOf(caseKey) })
      setFocusOn('edit')
      return
    }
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
        buttonRef={launcher}
        place={place}
        aria-expanded={false}
        title="Bấm để mở. Kéo hoặc dùng phím mũi tên để dời chỗ."
        onPress={() => toggle(true)}
      >
        <span className="badge">Dữ liệu giả</span>
        <span>{scenario.name}</span>
      </Launcher>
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
        {/* Not while something is being written, which would be lost with the page. */}
        {view.name === 'main' ? (
          <button
            type="button"
            role="switch"
            aria-checked={true}
            className="badge"
            title="Tắt để dùng API thật trong tab này. Trang sẽ tải lại."
            onClick={() => turn(false)}
          >
            Dữ liệu giả
          </button>
        ) : (
          <span className="badge">Dữ liệu giả</span>
        )}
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
          <button type="button" aria-pressed={tab === 'cases'} onClick={() => setTab('cases')}>
            Test case
            {cases.length > 0 && <span className="count">{cases.length}</span>}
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
      {/* Firefox would stop here with Tab and read all of it. What is inside can be reached anyway. */}
      <div className="body" tabIndex={-1}>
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
              save(isNew ? { ...draft, id: idFrom(draft.name) } : draft, view.base, view.caseKey)
            }
            onCancel={() => (isNew ? show({ name: 'create' }, 'source') : back('edit'))}
          />
        )}
        {view.name === 'create' && (
          <Create
            session={session}
            library={library}
            visited={pages.store.getState().calls}
            onWrite={write}
            onCreated={() => back('running')}
            onClose={() => back('create-open')}
          />
        )}
        {view.name === 'import' && (
          <Import
            session={session}
            library={library}
            files={files}
            onDone={() => back(tab === 'cases' ? 'cases-open' : 'import-open')}
            onCases={() => {
              setTab('cases')
              back('cases-open')
            }}
          />
        )}
        {view.name === 'cases' && (
          <AddCases
            draft={casesDraft}
            session={session}
            files={files}
            pages={pages}
            onChange={setCasesDraft}
            onSaved={() => back('cases-open')}
            onClose={() => back('cases-open')}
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
            {notice && (
              <div role="status" className="note good">
                <p>{notice}</p>
                <button
                  type="button"
                  className="square"
                  aria-label="Đóng thông báo"
                  onClick={() => setNotice(null)}
                >
                  <Icon name="cross" />
                </button>
              </div>
            )}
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
                pages={pages}
                onCreate={() => show({ name: 'create' }, 'source')}
                onEdit={edit}
                onImport={() => show({ name: 'import' }, null)}
                onShare={() => share()}
              />
            )}
            {tab === 'cases' && (
              <Cases
                session={session}
                files={files}
                pages={pages}
                base={base}
                open={openCase}
                onOpen={setOpenCase}
                onAdd={() => show({ name: 'cases' }, 'sheet')}
                onImport={() => show({ name: 'import' }, null)}
                onEdit={({ key }, source) => {
                  const form = toForm(withPage(source), source.id)
                  show({ name: 'edit', form, initial: form, caseKey: key }, 'name')
                }}
                onReport={share}
              />
            )}
            {tab === 'log' && <Log entries={log} endpoints={session.endpoints} />}
            {tab === 'claude' && <Connection bridge={bridge} bridgePort={bridgePort} />}
          </>
        )}
      </div>
      {/* Also when empty: appearing later, it would cover the scenario that was scrolled to. */}
      {view.name === 'main' && (tab === 'scenarios' || tab === 'cases') && (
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
