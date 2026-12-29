import type { Endpoints, Scenario } from '@ui-state-playground/contracts'
import { useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { LogEntry } from '../engine/engine.ts'
import { downloadText, fileName, toFileText } from '../storage/file.ts'
import { missingFields, REPORT_FIELDS, toReportText, type Report } from '../storage/report.ts'
import { Field } from './Field.tsx'

/** Taken when the view is opened, so running something else does not change the report. */
export type Sharing = { scenario: Scenario; log: readonly LogEntry[]; report: Report }

type ShareProps = {
  sharing: Sharing
  endpoints: Endpoints
  onChange: Dispatch<SetStateAction<Report>>
  onDone: () => void
}

const LINES: Partial<Record<keyof Report, number>> = { steps: 5, actual: 2, expected: 2 }

export function Share({ sharing, endpoints, onChange, onDone }: ShareProps) {
  const { scenario, log, report } = sharing
  const file = useMemo(() => toFileText(scenario), [scenario])
  const name = fileName(scenario)
  const text = toReportText(report, scenario, log, endpoints)
  const missing = missingFields(report, scenario)
  const preview = useRef<HTMLTextAreaElement>(null)
  const [message, setMessage] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setMessage('Đã sao chép. Dán vào Backlog và đính kèm file.')
    } catch {
      preview.current?.focus()
      preview.current?.select()
      setMessage(
        'Trình duyệt không cho sao chép tự động. Nội dung đã được chọn, bấm Ctrl+C hoặc ⌘C.',
      )
    }
  }

  return (
    <section aria-label="Chia sẻ">
      <h2>Chia sẻ “{scenario.name}”</h2>
      <h3>1. File kịch bản</h3>
      <p className="muted">
        Chứa dữ liệu giả ban đầu và thứ tự phản hồi. Không có nhật ký hay thông tin kết nối.
      </p>
      <details>
        <summary>Xem nội dung {name}</summary>
        <textarea aria-label={`Nội dung ${name}`} className="wide" rows={8} readOnly value={file} />
      </details>
      <button
        type="button"
        className="primary"
        data-focus="share"
        onClick={() => downloadText(name, file)}
      >
        Tải file
      </button>

      <h3>2. Nội dung báo lỗi cho Backlog</h3>
      {(Object.keys(REPORT_FIELDS) as (keyof Report)[]).map((field) => {
        const onInput = ({ target }: { target: { value: string } }) => {
          setMessage('')
          onChange((old) => ({ ...old, [field]: target.value }))
        }
        return (
          <Field key={field} label={REPORT_FIELDS[field]}>
            {(props) =>
              LINES[field] ? (
                <textarea
                  {...props}
                  className="prose"
                  rows={LINES[field]}
                  value={report[field]}
                  onChange={onInput}
                />
              ) : (
                <input {...props} value={report[field]} onChange={onInput} />
              )
            }
          </Field>
        )
      })}
      <Field label="Xem trước, kiểm tra lại trước khi gửi">
        {(props) => (
          <textarea {...props} ref={preview} className="prose" rows={8} readOnly value={text} />
        )}
      </Field>
      {missing.length > 0 && (
        <p className="muted">
          Còn thiếu: {missing.map((field) => REPORT_FIELDS[field].toLowerCase()).join(', ')}.
        </p>
      )}
      <div className="row">
        <button type="button" className="primary" disabled={missing.length > 0} onClick={copy}>
          Sao chép nội dung
        </button>
        <button type="button" onClick={onDone}>
          Đóng
        </button>
      </div>
      <p role="status">{message}</p>
    </section>
  )
}
