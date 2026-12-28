import type { LogEntry } from '../engine/engine.ts'

const time = new Intl.DateTimeFormat('vi', { timeStyle: 'medium' })

function describe({ endpoint, turn, status, outcome }: LogEntry) {
  if (outcome === 'cancelled') return 'đã hủy'
  if (outcome === 'answered') return String(status)
  if (!endpoint) return `${status}, API chưa khai báo`
  return turn ? `${status}, đã hết lượt` : `${status}, ngoài kịch bản`
}

/** Newest first, because that is the request the person just caused. */
export function Log({ entries }: { entries: readonly LogEntry[] }) {
  return (
    <section>
      <h2>Nhật ký gọi API ({entries.length})</h2>
      {entries.length === 0 ? (
        <p className="muted">Chưa có request nào từ khi chạy kịch bản này.</p>
      ) : (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable area must be reachable by keyboard.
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
                  <td>{time.format(entry.at)}</td>
                  <td>
                    <code>{entry.endpoint ?? '—'}</code>
                  </td>
                  <td>{entry.turn ?? '—'}</td>
                  <td className={entry.status && entry.status < 400 ? 'good' : 'bad'}>
                    {describe(entry)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </section>
  )
}
