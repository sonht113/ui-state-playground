import type { Endpoints } from '@ui-state-playground/contracts'
import type { LogEntry } from '../engine/engine.ts'
import { describeStatus, isFailure } from '../status.ts'
import { describeApi } from './describe.ts'
import { Name } from './Name.tsx'

const time = new Intl.DateTimeFormat('vi', { timeStyle: 'medium' })

export const isGood = ({ status }: LogEntry) => !isFailure(status)

export function describeEntry({ endpoint, turn, status, outcome }: LogEntry) {
  if (outcome === 'cancelled') return 'đã hủy'
  if (outcome === 'answered') return describeStatus(status)
  if (outcome === 'broken') return `${status}, lỗi trong config`
  if (!endpoint) return `${status}, API chưa khai báo`
  return turn ? `${status}, đã hết lượt` : `${status}, ngoài kịch bản`
}

type LogProps = { entries: readonly LogEntry[]; endpoints: Endpoints }

/** Newest first, because that is the request the person just caused. */
export function Log({ entries, endpoints }: LogProps) {
  if (entries.length === 0) {
    return (
      <div className="blank">
        <b>Chưa có lượt gọi nào</b>
        <p className="muted">Thao tác trong app, mỗi lần app gọi API sẽ hiện ở đây.</p>
      </div>
    )
  }
  return (
    // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- a scrollable area must be reachable by keyboard.
    <section className="log" tabIndex={0} aria-label="Nhật ký gọi API">
      <table>
        <thead>
          <tr>
            <th>Giờ</th>
            <th>API</th>
            <th>Lượt</th>
            <th>Kết quả</th>
          </tr>
        </thead>
        <tbody>
          {entries.toReversed().map((entry) => (
            <tr key={entry.id}>
              <td className="muted">{time.format(entry.at)}</td>
              <td>{entry.endpoint ? <Name {...describeApi(endpoints, entry.endpoint)} /> : '—'}</td>
              <td>{entry.turn ?? '—'}</td>
              <td>
                <span className={`tag ${isGood(entry) ? 'good' : 'bad'}`}>
                  {describeEntry(entry)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
