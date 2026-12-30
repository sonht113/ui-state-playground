import type { Endpoints, Scenario } from '@ui-state-playground/contracts'
import { useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import {
  DESCRIPTION_LIMIT,
  submitTicket,
  TITLE_LIMIT,
  type BacklogConfig,
  type TicketSubmission,
} from '../backlog.ts'
import type { LogEntry } from '../engine/engine.ts'
import { downloadText, fileName, toFileText } from '../storage/file.ts'
import { missingFields, REPORT_FIELDS, toReportText, type Report } from '../storage/report.ts'
import { Field } from './Field.tsx'

/** Taken when the view is opened, so running something else does not change the report. */
export type Sharing = {
  scenario: Scenario
  log: readonly LogEntry[]
  report: Report
  ticket?: { title: string; project: string; submission?: TicketSubmission }
}

type ShareProps = {
  sharing: Sharing
  endpoints: Endpoints
  backlog?: BacklogConfig
  onChange: Dispatch<SetStateAction<Sharing>>
  onDone: () => void
}

const LINES: Partial<Record<keyof Report, number>> = { steps: 5, actual: 2, expected: 2 }

export function Share({ sharing, endpoints, backlog, onChange, onDone }: ShareProps) {
  const { scenario, log, report, ticket } = sharing
  const file = useMemo(() => toFileText(scenario), [scenario])
  const name = fileName(scenario)
  const text = toReportText(report, scenario, log, endpoints)
  const missing = missingFields(report, scenario)
  const preview = useRef<HTMLTextAreaElement>(null)
  const submitting = useRef(false)
  const [message, setMessage] = useState('')
  const submission = ticket?.submission
  const sending = submission?.status === 'sending'
  const locked = sending || submission?.status === 'created'
  const tooLong = text.length > DESCRIPTION_LIMIT
  const canSend =
    !!ticket?.title.trim() &&
    !!ticket.project &&
    !missing.length &&
    !tooLong &&
    !locked &&
    (submission?.status !== 'failed' || submission.retryable)

  function updateTicket(update: Partial<NonNullable<Sharing['ticket']>>) {
    onChange((old) => (old.ticket ? { ...old, ticket: { ...old.ticket, ...update } } : old))
  }

  async function createTicket() {
    if (!canSend || !backlog || !ticket || submitting.current) return
    submitting.current = true
    updateTicket({ submission: { status: 'sending' } })
    try {
      updateTicket({
        submission: await submitTicket(backlog.endpoint, {
          title: ticket.title.trim(),
          project: ticket.project,
          description: text,
          attachment: { name, text: file },
        }),
      })
    } finally {
      submitting.current = false
    }
  }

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
          const value = target.value
          onChange((old) => ({ ...old, report: { ...old.report, [field]: value } }))
        }
        return (
          <Field key={field} label={REPORT_FIELDS[field]}>
            {(props) =>
              LINES[field] ? (
                <textarea
                  {...props}
                  className="prose"
                  rows={LINES[field]}
                  readOnly={locked}
                  value={report[field]}
                  onChange={onInput}
                />
              ) : (
                <input {...props} readOnly={locked} value={report[field]} onChange={onInput} />
              )
            }
          </Field>
        )
      })}
      {backlog && ticket && (
        <>
          <Field label="Tiêu đề ticket">
            {(props) => (
              <input
                {...props}
                maxLength={TITLE_LIMIT}
                readOnly={locked}
                value={ticket.title}
                onChange={(event) => updateTicket({ title: event.target.value })}
              />
            )}
          </Field>
          <Field label="Project Backlog">
            {(props) => (
              <select
                {...props}
                value={ticket.project}
                disabled={locked}
                onChange={(event) => updateTicket({ project: event.target.value })}
              >
                {!ticket.project && (
                  <option value="" disabled>
                    Chọn project
                  </option>
                )}
                {backlog.projects.map((project) => (
                  <option key={project} value={project}>
                    {project}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </>
      )}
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
      {ticket && tooLong && <p className="muted">Nội dung quá dài để gửi lên Backlog.</p>}
      <div className="row">
        {ticket && (
          <button type="button" className="primary" disabled={!canSend} onClick={createTicket}>
            {sending ? 'Đang tạo ticket…' : 'Tạo ticket Backlog'}
          </button>
        )}
        <button
          type="button"
          className={ticket ? undefined : 'primary'}
          disabled={missing.length > 0}
          onClick={copy}
        >
          Sao chép nội dung
        </button>
        <button type="button" disabled={sending} onClick={onDone}>
          Đóng
        </button>
      </div>
      {ticket && (
        <p role="status">
          {sending && 'Đang gửi báo lỗi và file kịch bản lên Backlog.'}
          {submission?.status === 'failed' && submission.error}
          {submission?.status === 'created' && (
            <>
              Đã tạo{' '}
              <a href={submission.issue.url} target="_blank" rel="noreferrer">
                {submission.issue.issueKey}
              </a>{' '}
              kèm file {name}.
            </>
          )}
        </p>
      )}
      <p role="status">{message}</p>
    </section>
  )
}
