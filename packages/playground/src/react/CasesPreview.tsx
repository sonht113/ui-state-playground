import { useMemo, useState } from 'react'
import { useStore } from 'zustand'
import { contentOf, type ParsedCases, type TestCase } from '../cases/parse.ts'
import { createPlanner } from '../cases/planner.ts'
import type { Session } from '../session.ts'
import type { Files } from '../storage/files.ts'
import { CaseLine } from './CaseRow.tsx'
import { Fold } from './Fold.tsx'

const MAX_SHOWN = 6

type CasesPreviewProps = {
  parsed: ParsedCases
  session: Session
  files: Files
  onSaved: () => void
  onClose: () => void
}

/** What would be added. Nothing is kept before the person says so. */
export function CasesPreview({ parsed, session, files, onSaved, onClose }: CasesPreviewProps) {
  const { cases, notes } = parsed
  const known = useStore(files.store).cases
  const planOf = useMemo(() => createPlanner(session), [session])
  const [keep, setKeep] = useState(true)
  const [busy, setBusy] = useState(false)

  const plans = cases.map((test) => ({ test, plan: planOf(test) }))
  const count = (state: string) => plans.filter(({ plan }) => plan.state === state).length
  const [ready, open, blocked, real] = ['ready', 'open', 'blocked', 'real'].map(count)
  const missing = [...new Set(plans.flatMap(({ plan }) => plan.missing))]
  const problems = plans.flatMap(({ test, plan }) =>
    plan.problems.map((problem) => `${test.code || test.title}: ${problem}`),
  )

  const oldOf = ({ key }: TestCase) => known.find((item) => item.key === key)
  const isChanged = (test: TestCase) => {
    const old = oldOf(test)
    return !old || contentOf(old) !== contentOf(test)
  }
  const existing = cases.filter(oldOf)
  const changed = existing.filter(isChanged)
  const edited = existing.filter((test) => Object.keys(oldOf(test)?.edit ?? {}).length)
  const show = ({ test, plan }: (typeof plans)[number]) => (
    <li key={test.key} className="line">
      <CaseLine test={test} plan={plan} />
    </li>
  )

  return (
    <div role="group" aria-label="Xem trước">
      {notes.map((note) => (
        <p key={note} className="note">
          {note}
        </p>
      ))}
      {cases.length > 0 && (
        <>
          <p className="counts">
            <b>{cases.length} test case</b>
            {!!ready && <span className="tag good">{ready} sẵn sàng</span>}
            {!!open && <span className="tag">{open} chưa rõ API</span>}
            {!!blocked && <span className="tag slow">{blocked} chưa chạy được</span>}
            {!!real && <span className="tag">{real} cần API thật</span>}
          </p>
          {missing.length > 0 && (
            <p className="note">
              File API chưa có: {missing.join(', ')}. Vẫn lưu được, có file API mới thì tự chạy
              được.
            </p>
          )}
          {problems.slice(0, 3).map((problem) => (
            <p key={problem} className="note">
              {problem}
            </p>
          ))}
          <ul className="list compact">{plans.slice(0, MAX_SHOWN).map(show)}</ul>
          {plans.length > MAX_SHOWN && (
            <Fold title={`Xem thêm ${plans.length - MAX_SHOWN} test case`}>
              <ul className="list compact">{plans.slice(MAX_SHOWN).map(show)}</ul>
            </Fold>
          )}
          {existing.length > 0 && (
            <p className="small">
              {existing.length} test case trùng mã với bản đang có sẽ được ghi đè
              {changed.length < existing.length &&
                `, trong đó ${existing.length - changed.length} cái không đổi gì`}
              . Cái nào đổi nội dung thì kết quả cũ bị xóa để test lại.
            </p>
          )}
          {edited.length > 0 && (
            <label className="choice">
              <input
                type="checkbox"
                checked={keep}
                onChange={({ target }) => setKeep(target.checked)}
              />
              <span>
                Giữ phần bạn đã đổi trong panel ở {edited.length} test case (
                {edited
                  .slice(0, 3)
                  .map(({ code, title }) => code || title)
                  .join(', ')}
                {edited.length > 3 && '…'})
              </span>
            </label>
          )}
        </>
      )}
      <div className="actions row">
        <button
          type="button"
          className="primary"
          disabled={busy || !cases.length}
          onClick={async () => {
            setBusy(true)
            await files.saveCases(cases, keep)
            onSaved()
          }}
        >
          Lưu {cases.length || ''} test case
        </button>
        <button type="button" onClick={onClose}>
          Đóng
        </button>
      </div>
    </div>
  )
}
