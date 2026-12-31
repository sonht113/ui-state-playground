import { useEffect, useState } from 'react'
import { lab, setLab, type LabOption } from './lab.ts'

const OPTIONS: Record<LabOption, string> = {
  brokenDelete: 'Bản lỗi: xóa thất bại nhưng dòng không hiện lại',
  retryDelete: 'App tự gọi lại một lần khi xóa lỗi',
  ownWorker: 'App có sẵn service worker riêng',
  mockOff: 'Tắt mock, gọi thẳng server test',
  startOff: 'Mở tab mới thì dùng API thật, bật dữ liệu giả bằng nút',
  noApis: 'Không khai báo API nào trong code, chờ file API',
}

export function LabPanel({ playground }: { playground: boolean }) {
  const [count, setCount] = useState<number | null>(null)
  useEffect(() => {
    const poll = async () => {
      try {
        const response = await fetch('/__test/counter')
        setCount(((await response.json()) as { apiRequests: number }).apiRequests)
      } catch {
        setCount(null)
      }
    }
    void poll()
    const timer = setInterval(poll, 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <details className="lab" open>
      <summary>Tùy chọn thử nghiệm (riêng cho tab này)</summary>
      {(Object.keys(OPTIONS) as LabOption[])
        .filter((option) => playground || !['mockOff', 'startOff', 'noApis'].includes(option))
        .map((option) => (
          <label key={option}>
            <input
              type="checkbox"
              defaultChecked={lab[option]}
              onChange={(event) => setLab(option, event.target.checked)}
            />{' '}
            {OPTIONS[option]}
          </label>
        ))}
      <p>
        Request thật tới server: <b data-testid="counter">{count ?? '—'}</b>{' '}
        <button
          type="button"
          onClick={async () => {
            await fetch('/__test/reset', { method: 'POST' })
            location.reload()
          }}
        >
          Đặt lại server test
        </button>
      </p>
    </details>
  )
}
