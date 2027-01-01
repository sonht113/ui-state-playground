import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { currentRun, OFFLINE, useRun, type ApiError } from './api.ts'
import { Icon } from './Icon.tsx'
import type { Status } from './types.ts'

const vnd = new Intl.NumberFormat('vi', { style: 'currency', currency: 'VND' })
export const money = (amount: number) => vnd.format(amount)
const compact = new Intl.NumberFormat('vi', { notation: 'compact', maximumFractionDigits: 1 })
export const shortMoney = (amount: number) => compact.format(amount)

const clock = new Intl.DateTimeFormat('vi', { hour: '2-digit', minute: '2-digit' })
const dayAndMonth = new Intl.DateTimeFormat('vi', { day: '2-digit', month: '2-digit' })
export function when(iso: string) {
  const at = new Date(iso)
  const day = new Date()
  const isToday = at.toDateString() === day.toDateString()
  day.setDate(day.getDate() - 1)
  const isYesterday = at.toDateString() === day.toDateString()
  const name = isToday ? 'Hôm nay' : isYesterday ? 'Hôm qua' : dayAndMonth.format(at)
  return `${name} ${clock.format(at)}`
}

export const STATUSES: Record<Status, string> = {
  new: 'Chờ xác nhận',
  shipping: 'Đang giao',
  done: 'Đã giao',
  cancelled: 'Đã hủy',
}
export const Pill = ({ status }: { status: Status }) => (
  <span className={`pill ${status}`}>{STATUSES[status]}</span>
)

export function Avatar({ name, image }: { name: string; image?: string | null }) {
  if (image) return <img className="avatar" src={image} alt="" />
  return (
    <span className="avatar" aria-hidden="true">
      {name.split(' ').at(-1)?.[0]}
    </span>
  )
}

/** Turned off in the panel. */
const isOff = sessionStorage.getItem('playground:on') === '0'

/** Why it did not work, for the person who waits for it. */
export function reasonOf({ status }: ApiError) {
  if (isOff) return 'Demo này không có API thật. Bấm nút Dữ liệu giả ở góc dưới để bật lại.'
  if (status === OFFLINE) return 'Hãy kiểm tra kết nối mạng.'
  if (status === 403) return 'Hãy nhờ chủ tiệm cấp quyền.'
  if (status === 404) return 'Có thể mục này đã bị xóa.'
  return `Máy chủ báo lỗi ${status}.`
}

type FailureProps = { what: string; error: ApiError; onRetry: () => unknown }

/** In place of what could not be loaded. */
export function Failure({ what, error, onRetry }: FailureProps) {
  const isDenied = error.status === 403
  const title = isDenied ? 'Bạn không có quyền xem' : 'Không tải được'
  return (
    <div role="alert" className="blank">
      {isDenied && <Icon name="lock" />}
      <b>
        {title} {what}
      </b>
      <p>{reasonOf(error)}</p>
      {!isDenied && (
        <button type="button" onClick={() => void onRetry()}>
          Tải lại
        </button>
      )}
    </div>
  )
}

type ProblemProps = { what: string; error: ApiError | null; onRetry?: () => void }

/** A change that was not saved. */
export function Problem({ what, error, onRetry }: ProblemProps) {
  if (!error) return null
  const isDenied = error.status === 403
  return (
    <div role="alert" className="notice">
      <p>
        <b>{isDenied ? `Bạn không có quyền ${what}.` : `Chưa ${what} được.`}</b> {reasonOf(error)}
      </p>
      {onRetry && !isDenied && (
        <button type="button" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  )
}

export const Blank = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="blank">
    <b>{title}</b>
    {children}
  </div>
)

export const Loading = ({ what, lines = 4 }: { what: string; lines?: number }) => (
  <div role="status" aria-label={`Đang tải ${what}`} className="loading">
    {Array.from({ length: lines }, (_, line) => line).map((line) => (
      <span key={line} />
    ))}
  </div>
)

type DialogProps = { title: string; onClose: () => void; children: ReactNode }

export function Dialog({ title, onClose, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => dialog.current?.showModal(), [])
  return (
    <dialog ref={dialog} aria-label={title} onClose={onClose}>
      <h2>{title}</h2>
      {children}
    </dialog>
  )
}

type Message = { text: string; isBad: boolean; run: number }
let message: Message | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const tell = (next: Message | null) => {
  message = next
  for (const listener of listeners) listener()
}

/** Shows a short message at the bottom for a while. */
export function say(text: string, isBad = false) {
  clearTimeout(timer)
  tell({ text, isBad, run: currentRun() })
  timer = setTimeout(() => tell(null), 5000)
}

export function Toast() {
  const said = useSyncExternalStore(subscribe, () => message)
  // It was about another scenario.
  const shown = useRun() === said?.run && said
  // Some browsers place it by the nearest container, which here is as long as the whole page.
  return createPortal(
    <div role="status" className="toasts">
      {shown && <p className={shown.isBad ? 'toast bad' : 'toast'}>{shown.text}</p>}
    </div>,
    document.body,
  )
}
