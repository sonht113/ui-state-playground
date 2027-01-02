import type { Scenario } from '@ui-state-playground/contracts'
import { useState } from 'react'
import { useStore } from 'zustand'
import { turn } from '../browser/power.ts'
import { queryOfCall, type CasePlan } from '../cases/compile.ts'
import { plain, SITUATIONS } from '../cases/outcome.ts'
import type { CaseApi } from '../cases/parse.ts'
import { addressOf, isSamePage } from '../cases/place.ts'
import { labelOf } from '../endpoints.ts'
import { describeQuery, queryChoices, toQueryText } from '../limits.ts'
import { apisOn, type Pages } from '../pages.ts'
import type { Session } from '../session.ts'
import type { CaseItem, CaseResult } from '../storage/files.ts'
import { toneOf } from './CaseRow.tsx'
import { Fold } from './Fold.tsx'
import { Icon } from './Icon.tsx'
import { Situations } from './Situations.tsx'

type CaseDetailProps = {
  item: CaseItem
  plan: CasePlan
  isRunning: boolean
  session: Session
  pages: Pages
  base: string
  /** The one after this. Undefined at the end. */
  next?: CaseItem
  onRun: (scenario: Scenario) => void
  onNext: () => void
  onResult: (status: CaseResult['status'] | undefined) => void
  /** Undefined goes back to what the test case says. */
  onChoose: (apis: CaseApi[] | undefined) => void
  onEdit: (scenario: Scenario) => void
  onReport: () => void
  onImport: () => void
  onRemove: () => void
}

/** One test case while it is being tested. */
export function CaseDetail(props: CaseDetailProps) {
  const { item, plan, isRunning, session, pages, base, next } = props
  const { onRun, onNext, onResult, onChoose, onEdit, onReport, onImport, onRemove } = props
  const { before, steps, expected, page, screen, result, edit } = item
  const { state, scenario, isGuess, problems, missing } = plan
  const { endpoints } = session
  const visited = useStore(pages.store)
  const [isRemoving, setIsRemoving] = useState(false)
  const isHere = isSamePage(page, visited.page, base)
  const address = isHere ? undefined : addressOf(page, base, visited.page)
  const status = result?.status

  const called = isHere || !page ? apisOn(visited, session.api) : undefined
  const choices = [
    ...new Set([
      ...plan.apis.flatMap(({ alias }) => alias ?? []),
      ...(called ? [...called.called, ...called.likely] : []),
    ]),
  ]
  /** What the test case says about an API, or about the requests to it with this query. */
  const isAbout = (api: CasePlan['apis'][number], alias: string, query: string) =>
    api.alias === alias && toQueryText(queryOfCall(api.call)) === query
  const pick = (alias: string, query: string, text: string | undefined) => {
    const others = plan.apis
      .filter((api) => !isAbout(api, alias, query))
      .map(({ call, text, data }) => ({ call, text, ...(data !== undefined && { data }) }))
    const { method = 'GET', path = '' } = endpoints[alias] ?? {}
    const call = `${method} ${path}${query && `?${query}`}`
    onChoose(text ? [...others, { call, text }] : others)
  }
  const isChanged = !!edit.apis || !!edit.scenario

  return (
    <div className="detail">
      {!isHere && (page || screen) && (
        <div className="place">
          <span>
            Ở màn hình {page ? <code title={page}>{page}</code> : <b>{screen}</b>}
            {page && !address && ', mở một dòng bất kỳ'}
          </span>
          {address && (
            <button type="button" className="soft" onClick={() => location.assign(address)}>
              Mở màn hình
            </button>
          )}
        </div>
      )}
      {before && <Part name="Điều kiện" text={before} />}
      {steps && <Part name="Các bước" text={steps} />}
      {expected && <Part name="Mong đợi" text={expected} />}

      {state === 'real' && (
        <div className="note">
          <p>
            Cần API thật{item.real && `: ${item.real}`}. Tắt dữ liệu giả để test, xong bật lại rồi
            ghi kết quả ở đây.
          </p>
          <button type="button" onClick={() => turn(false)}>
            Dùng API thật
          </button>
        </div>
      )}
      {state === 'blocked' && (
        <div className="note">
          {missing.length > 0 && (
            <>
              <p>
                Panel chưa biết API: {missing.join(', ')}. Nhập file API mới nhất của dev, hoặc báo
                dev nếu file đã mới.
              </p>
              <button type="button" onClick={onImport}>
                <Icon name="import" />
                Nhập file API
              </button>
            </>
          )}
          {problems.map((problem) => (
            <p key={problem}>{problem}</p>
          ))}
        </div>
      )}

      <div role="group" aria-label="API trả về">
        {state !== 'real' && <h3>API trả về</h3>}
        {edit.scenario ? (
          <p className="small">Theo kịch bản bạn đã sửa tay.</p>
        ) : (
          <ul className="answers">
            {plan.apis.map(({ call, alias, text, data }) => (
              <li key={call}>
                <span title={call}>
                  {alias ? labelOf(endpoints, alias) : call}
                  {alias && queryOfCall(call) && ` (${describeQuery(queryOfCall(call))})`}
                </span>
                <span className={`tag ${toneOf(text)}`}>{text || 'thành công'}</span>
                {data !== undefined && <span className="tag">nội dung riêng</span>}
              </li>
            ))}
            {!plan.apis.length && state !== 'real' && (
              <li className="muted small">
                {state === 'ready'
                  ? 'Mọi API như bình thường.'
                  : 'Test case không nói API trả về gì, nên app đang chạy như bình thường.'}
              </li>
            )}
          </ul>
        )}
        {isGuess && (
          <p className="muted small">Panel đoán từ tên test case. Chưa đúng thì đổi bên dưới.</p>
        )}
        {!edit.scenario && (
          <Fold
            title={state === 'real' ? 'Vẫn dùng dữ liệu giả' : 'Đổi tình huống'}
            open={state === 'open'}
          >
            {choices.map((alias) => {
              const own = plan.apis.filter((api) => api.alias === alias)
              const given = own.map(({ call }) => toQueryText(queryOfCall(call)))
              return (
                <Situations
                  key={alias}
                  session={session}
                  source={session.presets[0]}
                  alias={alias}
                  limits={[...new Set([...given, ...queryChoices(visited.queries[alias])])].filter(
                    Boolean,
                  )}
                  initial={given[0]}
                  isOn={(kind, _, query) =>
                    own.some(
                      (api) =>
                        isAbout(api, alias, query) && plain(SITUATIONS[kind]) === plain(api.text),
                    )
                  }
                  undo="Bấm để về bình thường"
                  onPick={(kind, _, wasOn, query) =>
                    pick(alias, query, wasOn ? undefined : SITUATIONS[kind])
                  }
                />
              )
            })}
            {!choices.length && (
              <p className="muted small">
                Mở màn hình của test case này trước, panel sẽ biết màn hình gọi API nào.
              </p>
            )}
          </Fold>
        )}
        {isChanged && (
          <p className="small changed">
            Bạn đã đổi so với bản gốc.
            <button type="button" className="link" onClick={() => onChoose(undefined)}>
              Về bản gốc
            </button>
          </p>
        )}
      </div>

      <div className="row verdict" role="group" aria-label="Kết quả">
        <button
          type="button"
          className="passed"
          aria-pressed={status === 'passed'}
          onClick={() => onResult(status === 'passed' ? undefined : 'passed')}
        >
          <Icon name="check" />
          Đạt
        </button>
        <button
          type="button"
          className="failed"
          aria-pressed={status === 'failed'}
          onClick={() => onResult(status === 'failed' ? undefined : 'failed')}
        >
          <Icon name="cross" />
          Không đạt
        </button>
      </div>
      {status && (
        <div className="row after">
          {status === 'failed' && isRunning && (
            <button type="button" data-focus="share-open" onClick={onReport}>
              <Icon name="share" />
              Báo lỗi
            </button>
          )}
          {next && (
            <button type="button" className="primary" onClick={onNext}>
              Tiếp: {next.code || next.title}
              <Icon name="next" />
            </button>
          )}
        </div>
      )}
      <div className="row small-tools">
        {scenario && (
          <>
            <button type="button" onClick={() => onRun(scenario)}>
              <Icon name="play" />
              {isRunning ? 'Chạy lại' : 'Chạy'}
            </button>
            <button type="button" data-focus="edit" onClick={() => onEdit(scenario)}>
              <Icon name="edit" />
              Sửa
            </button>
          </>
        )}
        {!item.isBuiltIn && (
          <button
            type="button"
            aria-expanded={isRemoving}
            onClick={() => setIsRemoving(!isRemoving)}
          >
            <Icon name="trash" />
            Xóa
          </button>
        )}
      </div>
      {isRemoving && (
        <div>
          <p>Xóa test case này cùng kết quả?</p>
          <div className="row after">
            <button type="button" className="primary danger" onClick={onRemove}>
              Xóa hẳn
            </button>
            <button type="button" onClick={() => setIsRemoving(false)}>
              Giữ lại
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

const Part = ({ name, text }: { name: string; text: string }) => (
  <div className="part">
    <h3>{name}</h3>
    <p>{text}</p>
  </div>
)
