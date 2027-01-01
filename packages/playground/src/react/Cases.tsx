import type { Scenario } from '@ui-state-playground/contracts'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { outlineCase, scenarioIdOf } from '../cases/compile.ts'
import { plain } from '../cases/outcome.ts'
import type { CaseApi } from '../cases/parse.ts'
import { isSamePage } from '../cases/place.ts'
import { createPlanner } from '../cases/planner.ts'
import { toResultText } from '../cases/results.ts'
import { nameOfPage, type Pages } from '../pages.ts'
import type { Session } from '../session.ts'
import type { CaseItem, Files } from '../storage/files.ts'
import { isSame } from '../storage/ids.ts'
import { CaseDetail } from './CaseDetail.tsx'
import { CaseLine, Mark } from './CaseRow.tsx'
import { Fold } from './Fold.tsx'
import { Icon } from './Icon.tsx'

/** With more of them, looking for one is faster than scrolling. */
const MANY = 8

type CasesProps = {
  session: Session
  files: Files
  pages: Pages
  /** The path the app is served under. */
  base: string
  /** Key of the test case that is open. */
  open: string | null
  onOpen: (key: string | null) => void
  onAdd: () => void
  onImport: () => void
  onEdit: (item: CaseItem, scenario: Scenario) => void
  onReport: (item: CaseItem) => void
}

/** The test cases of the team, the ones for the open page first. A click runs one. */
export function Cases(props: CasesProps) {
  const { session, files, pages, base, open, onOpen, onAdd, onImport, onEdit, onReport } = props
  const { cases, isBroken } = useStore(files.store)
  const { scenario: running } = useStore(session.store)
  const { page } = useStore(pages.store)
  const [query, setQuery] = useState('')
  const [asking, setAsking] = useState<'more' | 'results' | 'all' | null>(null)
  const [message, setMessage] = useState('')
  const planOf = useMemo(() => createPlanner(session), [session])
  const list = useRef<HTMLElement>(null)
  const moveTo = useRef<string | null>(null)

  useEffect(() => {
    if (!moveTo.current) return
    const row = list.current?.querySelector<HTMLElement>(`[data-case="${moveTo.current}"]`)
    moveTo.current = null
    row?.focus({ preventScroll: true })
    row?.closest('li')?.scrollIntoView({ block: 'nearest' })
  }, [open])

  if (!cases.length) {
    return <Start hasApis={Object.keys(session.endpoints).length} {...{ onAdd, onImport }} />
  }

  const isRunning = (item: CaseItem) => {
    // First, because it saves working out the data of all the others.
    if (!running.id.startsWith(scenarioIdOf(item.key))) return false
    const { scenario } = planOf(item, item.edit)
    return !!scenario && isSame({ ...running, id: '' }, { ...scenario, id: '' })
  }
  const run = (item: CaseItem) => {
    const { scenario } = planOf(item, item.edit)
    if (scenario) void session.tryOut(scenario)
  }
  const show = (item: CaseItem) => {
    moveTo.current = item.key
    setAsking(null)
    onOpen(item.key)
    run(item)
  }
  const choose = (item: CaseItem, apis: CaseApi[] | undefined) => {
    void files.chooseApis(item.key, apis)
    run({ ...item, edit: apis ? { apis } : {} })
  }

  const words = plain(query)
  const found = cases.filter(({ code, title }) => plain(`${code} ${title}`).includes(words))
  const isHere = (item: CaseItem) => isSamePage(item.page, page, base)
  const here = found.filter(isHere)
  const groups = new Map<string, CaseItem[]>()
  for (const item of found.filter((other) => !isHere(other))) {
    const place = item.page || item.screen || 'Chưa rõ màn hình'
    groups.set(place, [...(groups.get(place) ?? []), item])
  }
  const shown = [...here, ...[...groups.values()].flat()]

  const countOf = (items: readonly CaseItem[], status: 'passed' | 'failed') =>
    items.filter(({ result }) => result?.status === status).length
  const passed = countOf(cases, 'passed')
  const failed = countOf(cases, 'failed')
  const added = cases.filter(({ isBuiltIn }) => !isBuiltIn)

  const showRow = (item: CaseItem) => {
    const isOpen = item.key === open
    const plan = isOpen ? planOf(item, item.edit) : outlineCase(item, item.edit, session)
    return (
      <li key={item.key} className={isOpen ? 'active' : undefined}>
        <button
          type="button"
          className="pick"
          data-case={item.key}
          aria-expanded={isOpen}
          aria-current={isRunning(item) || undefined}
          onClick={() => (isOpen ? onOpen(null) : show(item))}
        >
          <CaseLine test={item} plan={plan} tag={item.edit.scenario && 'đã sửa tay'}>
            <Mark result={item.result} />
          </CaseLine>
        </button>
        {isOpen && (
          <CaseDetail
            item={item}
            plan={plan}
            isRunning={isRunning(item)}
            session={session}
            pages={pages}
            base={base}
            next={shown[shown.indexOf(item) + 1]}
            onRun={(scenario) => void session.tryOut(scenario)}
            onNext={() => {
              const next = shown[shown.indexOf(item) + 1]
              if (next) show(next)
            }}
            onResult={(status) => void files.setResult(item, status)}
            onChoose={(apis) => choose(item, apis)}
            onEdit={(scenario) => onEdit(item, scenario)}
            onReport={() => onReport(item)}
            onImport={onImport}
            onRemove={() => {
              onOpen(null)
              void files.removeCases([item.key])
            }}
          />
        )}
      </li>
    )
  }

  async function copyResults() {
    try {
      await navigator.clipboard.writeText(toResultText(cases))
      setMessage('Đã sao chép. Dán vào sheet.')
    } catch {
      setMessage('Trình duyệt không cho sao chép.')
    }
    setTimeout(() => setMessage(''), 4000)
  }

  return (
    <section ref={list} aria-label="Test case">
      <div className="progress">
        <p>
          <b>
            {passed + failed}/{cases.length}
          </b>{' '}
          đã test{passed > 0 && <span className="tag good">{passed} đạt</span>}
          {failed > 0 && <span className="tag bad">{failed} không đạt</span>}
        </p>
        <button type="button" data-focus="cases-open" onClick={onAdd}>
          <Icon name="plus" />
          Thêm
        </button>
        <button
          type="button"
          className="square"
          aria-label="Thao tác với test case"
          title="Thao tác khác"
          aria-expanded={asking !== null}
          onClick={() => setAsking(asking ? null : 'more')}
        >
          <Icon name="more" />
        </button>
        <span className="bar" aria-hidden="true">
          <span className="good" style={{ width: `${(passed / cases.length) * 100}%` }} />
          <span className="bad" style={{ width: `${(failed / cases.length) * 100}%` }} />
        </span>
      </div>
      {asking && (
        <div className="row menu">
          <button type="button" disabled={!passed && !failed} onClick={copyResults}>
            <Icon name="copy" />
            Sao chép kết quả
          </button>
          <button
            type="button"
            disabled={!passed && !failed}
            aria-expanded={asking === 'results'}
            onClick={() => setAsking('results')}
          >
            Test lại từ đầu
          </button>
          <button
            type="button"
            className="danger"
            disabled={!added.length}
            aria-expanded={asking === 'all'}
            onClick={() => setAsking('all')}
          >
            Xóa tất cả
          </button>
          {asking !== 'more' && (
            <div className="ask">
              <p>
                {asking === 'results'
                  ? `Xóa kết quả của ${passed + failed} test case? Test case vẫn còn.`
                  : `Xóa ${added.length} test case cùng kết quả? Không lấy lại được.`}
              </p>
              <div className="row">
                <button
                  type="button"
                  className="primary danger"
                  onClick={() => {
                    if (asking === 'results') void files.clearResults()
                    else void files.removeCases(added.map(({ key }) => key))
                    setAsking(null)
                  }}
                >
                  {asking === 'results' ? 'Xóa kết quả' : 'Xóa hết'}
                </button>
                <button type="button" onClick={() => setAsking('more')}>
                  Giữ lại
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      <p role="status" className="small muted copied">
        {message}
      </p>
      {isBroken && (
        <p role="status" className="note">
          Trình duyệt không cho lưu. Test case và kết quả mất khi đóng tab.
        </p>
      )}
      {cases.length > MANY && (
        <input
          type="search"
          className="find"
          aria-label="Tìm test case"
          placeholder="Tìm theo mã hoặc tên"
          value={query}
          onChange={({ target }) => setQuery(target.value)}
        />
      )}

      {here.length > 0 && (
        <div role="group" aria-label="Màn hình này" className="cases">
          <h2>
            Màn hình này <code title={page}>{nameOfPage(page)}</code>
          </h2>
          <ul className="list">{here.map(showRow)}</ul>
        </div>
      )}
      {!here.length && !words && (
        <p className="muted small">
          Chưa có test case cho màn hình đang mở <code>{nameOfPage(page)}</code>.
        </p>
      )}
      {!found.length && <p className="muted">Không có test case nào khớp.</p>}
      {groups.size > 0 && (
        <div role="group" aria-label="Màn hình khác" className="others">
          <h2>Màn hình khác</h2>
          {[...groups].map(([place, items], at) => {
            const done = items.filter(({ result }) => result).length
            const isOpen =
              !!words || items.some(({ key }) => key === open) || (!here.length && at === 0)
            return (
              <Fold
                key={place}
                open={isOpen}
                title={
                  <>
                    {place}{' '}
                    <span className="count">{done ? `${done}/${items.length}` : items.length}</span>
                  </>
                }
              >
                <ul className="list">{items.map(showRow)}</ul>
              </Fold>
            )
          })}
        </div>
      )}
    </section>
  )
}

type StartProps = { hasApis: number; onAdd: () => void; onImport: () => void }

/** What to do when there is nothing yet. */
const Start = ({ hasApis, onAdd, onImport }: StartProps) => (
  <section aria-label="Test case" className="start">
    <h2>Bấm test case nào, app hiện đúng tình huống đó</h2>
    <ol className="steps">
      <li className={hasApis ? 'done' : undefined}>
        <b>Cho panel biết app có API nào</b>
        {hasApis ? (
          <p className="muted">Xong, panel đang biết {hasApis} API.</p>
        ) : (
          <>
            <p className="muted">Xin dev file OpenAPI (Swagger) dạng .json rồi nhập vào.</p>
            <button type="button" className="primary" onClick={onImport}>
              <Icon name="import" />
              Nhập file API
            </button>
          </>
        )}
      </li>
      <li>
        <b>Đưa test case vào</b>
        <p className="muted">
          Copy các dòng trong sheet, nhờ AI chuyển giúp bằng câu lệnh có sẵn, rồi dán kết quả vào.
        </p>
        <button
          type="button"
          className={hasApis ? 'primary' : undefined}
          data-focus="cases-open"
          onClick={onAdd}
        >
          <Icon name="plus" />
          Thêm test case
        </button>
      </li>
      <li>
        <b>Bấm từng test case, ghi Đạt hoặc Không đạt</b>
        <p className="muted">Xong thì sao chép kết quả về lại sheet.</p>
      </li>
    </ol>
  </section>
)
