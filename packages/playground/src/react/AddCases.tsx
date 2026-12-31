import {
  Fragment,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import { missingFrom, type Missing } from '../cases/missing.ts'
import { parseCases, type TestCase } from '../cases/parse.ts'
import { promptFor } from '../cases/prompt.ts'
import type { Pages } from '../pages.ts'
import type { Session } from '../session.ts'
import type { Files } from '../storage/files.ts'
import { CasesPreview } from './CasesPreview.tsx'
import { Fold } from './Fold.tsx'
import { Icon } from './Icon.tsx'

/** Kept by the panel until all of it is saved, so that closing the view loses nothing. */
type CasesDraft = {
  sheet: string
  answer: string
  /** The ones of this sheet that were saved, when the answer did not have them all. */
  saved: readonly TestCase[]
}
export const NO_CASES: CasesDraft = { sheet: '', answer: '', saved: [] }

type AddCasesProps = {
  draft: CasesDraft
  onChange: Dispatch<SetStateAction<CasesDraft>>
  session: Session
  files: Files
  pages: Pages
  onSaved: () => void
  onClose: () => void
}

/** From rows of a sheet to test cases, with any AI in between. Nothing is sent by the panel. */
export function AddCases(props: AddCasesProps) {
  const { draft, onChange, session, files, pages, onSaved, onClose } = props
  const { sheet, answer, saved } = draft
  const direct = useMemo(() => parseCases(sheet).cases, [sheet])
  const parsed = useMemo(() => parseCases(answer), [answer])
  const isPart = saved.length > 0
  /** What is asked for: all of them, or the ones that were not saved yet. */
  const first = useMemo(() => {
    const { total, missing } = missingFrom(direct, saved)
    const { calls } = pages.store.getState()
    const text = promptFor(sheet, session, calls, saved.length ? missing : [])
    return { total, left: missing.length, text }
  }, [direct, saved, sheet, session, pages])
  /** What this answer still lacks. */
  const next = useMemo(() => {
    const found = missingFrom(direct, [...saved, ...parsed.cases])
    const rest = found.cut ? [found.cut, ...found.missing] : found.missing
    if (!rest.length || !parsed.cases.length) return undefined
    const { calls } = pages.store.getState()
    return { ...found, left: rest.length, text: promptFor(sheet, session, calls, rest) }
  }, [direct, saved, parsed, sheet, session, pages])
  const sheetBox = useRef<HTMLTextAreaElement>(null)
  const result = useRef<HTMLTextAreaElement>(null)

  /** What the AI says next goes below what is there. */
  function makeRoom() {
    onChange((old) => ({ ...old, answer: `${old.answer.trimEnd()}\n\n` }))
    requestAnimationFrame(() => {
      const box = result.current
      box?.focus()
      box?.setSelectionRange(box.value.length, box.value.length)
      box?.scrollTo(0, box.scrollHeight)
    })
  }

  return (
    <section aria-label="Thêm test case">
      <h2>Thêm test case</h2>
      <ol className="steps">
        <li>
          <label htmlFor="cases-sheet">
            <b>Dán test case từ sheet</b>
          </label>
          <p className="muted small">
            Chọn nhiều dòng một lần được. Copy cả dòng tên cột, không cần sửa lại cột nào.
          </p>
          <textarea
            ref={sheetBox}
            id="cases-sheet"
            data-focus="sheet"
            className="wide prose"
            rows={4}
            placeholder={'Mã\tTên\tCác bước\tKết quả mong đợi\nTC-001\t…'}
            value={sheet}
            onChange={({ target }) =>
              onChange((old) => ({ ...old, sheet: target.value, saved: [] }))
            }
          />
          {isPart ? (
            <div className="row">
              <span className="small found">
                Đã lưu {first.total - first.left} trong {first.total} test case, còn {first.left}.
              </span>
              <button
                type="button"
                className="link"
                onClick={() => {
                  onChange(NO_CASES)
                  sheetBox.current?.focus()
                }}
              >
                Dán sheet khác
              </button>
            </div>
          ) : (
            direct.length > 0 && <p className="small found">Đọc được {direct.length} test case.</p>
          )}
        </li>
        <li>
          <b>Nhờ AI chuyển giúp</b>
          <p className="muted small">
            Dán câu lệnh vào ChatGPT, Claude, Gemini… AI sẽ ghi thêm mỗi test case cần API trả về
            gì. Câu lệnh có test case, tên API và tên trường, không có dữ liệu của app.
          </p>
          <CopyPrompt
            text={first.text}
            label={isPart ? labelFor(first.left) : 'Sao chép câu lệnh'}
            said="Dán vào AI, rồi copy câu trả lời về bước 3."
            disabled={!sheet.trim()}
            isMain={!next}
          >
            {direct.length > 0 && !isPart && (
              <button
                type="button"
                title="Panel tự đoán tình huống từ tên test case. Bạn chỉnh lại sau được."
                onClick={() => {
                  onChange((old) => ({ ...old, answer: old.sheet }))
                  result.current?.scrollIntoView({ block: 'start' })
                }}
              >
                Bỏ qua AI
              </button>
            )}
          </CopyPrompt>
        </li>
        <li>
          <label htmlFor="cases-answer">
            <b>Dán câu trả lời của AI</b>
          </label>
          <textarea
            ref={result}
            id="cases-answer"
            className="wide"
            rows={5}
            placeholder="## TC-001: …"
            value={answer}
            onChange={({ target }) => onChange((old) => ({ ...old, answer: target.value }))}
          />
          {next && (
            <div className="note short" role="group" aria-label="AI trả lời thiếu">
              <p role="status">{describeMissing(next)}</p>
              <CopyPrompt
                text={next.text}
                label={labelFor(next.left)}
                said="Dán vào AI, rồi dán câu trả lời vào cuối ô bên trên. Không cần xóa phần đang có."
                isMain
                onCopied={makeRoom}
              />
            </div>
          )}
        </li>
      </ol>
      <CasesPreview
        parsed={parsed}
        session={session}
        files={files}
        onSaved={() => {
          // The one that was cut off is asked for again.
          const whole = next?.cut ? parsed.cases.slice(0, -1) : parsed.cases
          onChange(next ? { sheet, answer: '', saved: [...saved, ...whole] } : NO_CASES)
          onSaved()
        }}
        onClose={onClose}
      />
    </section>
  )
}

const labelFor = (left: number) => `Sao chép cho ${left} cái còn lại`
const MAX_NAMED = 6

function describeMissing({ total, missing, cut }: Missing) {
  const codes = [...new Set(missing.map(({ code }) => code))]
  const names = codes.slice(0, MAX_NAMED).map((code, at) => (
    <Fragment key={code}>
      {at > 0 && ', '}
      <span className="whole">{code}</span>
    </Fragment>
  ))
  const more = codes.length > MAX_NAMED ? ` và ${codes.length - MAX_NAMED} cái nữa` : ''
  return (
    <>
      {missing.length > 0 && (
        <>
          <b>
            AI trả thiếu {missing.length} trong {total} test case:
          </b>{' '}
          {names}
          {more}.{' '}
        </>
      )}
      {cut && (
        <>
          <span className="whole">{cut.code}</span> có vẻ bị cắt giữa chừng.
        </>
      )}
    </>
  )
}

type CopyPromptProps = {
  text: string
  label: string
  /** What to do after it was copied. */
  said: string
  disabled?: boolean
  isMain: boolean
  onCopied?: () => void
  children?: ReactNode
}

/** Without access to the clipboard the text is shown, to be copied by hand. */
function CopyPrompt(props: CopyPromptProps) {
  const { text, label, said, disabled = false, isMain, onCopied, children } = props
  const shown = useRef<HTMLTextAreaElement>(null)
  const [last, setLast] = useState<{ text: string; isCopied: boolean } | null>(null)
  // Another text has not been copied yet.
  const isCopied = last?.text === text ? last.isCopied : undefined

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setLast({ text, isCopied: true })
      onCopied?.()
    } catch {
      setLast({ text, isCopied: false })
    }
  }

  return (
    <>
      <div className="row">
        <button
          type="button"
          className={isMain ? 'primary' : undefined}
          disabled={disabled}
          onClick={copy}
        >
          <Icon name={isCopied ? 'check' : 'copy'} />
          {isCopied ? 'Đã sao chép' : label}
        </button>
        {children}
      </div>
      <p role="status" className="small">
        {isCopied && said}
        {isCopied === false &&
          'Trình duyệt không cho sao chép tự động. Mở “Xem câu lệnh”, chọn hết rồi copy.'}
      </p>
      {!disabled && (
        <Fold title="Xem câu lệnh" open={isCopied === false}>
          <textarea
            ref={shown}
            aria-label="Câu lệnh cho AI"
            className="wide"
            rows={8}
            readOnly
            value={text}
            onFocus={() => shown.current?.select()}
          />
        </Fold>
      )}
    </>
  )
}
