import { useEffect, useState } from 'react'
import { useStore } from './store.ts'
import { uiStore } from './users.ts'

export function TestServerStatus({ mocked }: { mocked: boolean }) {
  const { broken } = useStore(uiStore)
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    const read = async () => {
      const response = await fetch('/__test/counter')
      setCount(((await response.json()) as { apiRequests: number }).apiRequests)
    }
    const poll = () => read().catch(() => setCount(null))
    void poll()
    const timer = setInterval(poll, 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <footer style={{ fontFamily: 'system-ui', maxWidth: 640, margin: '0 auto', padding: '0 16px' }}>
      {!mocked && <p>Mock đang tắt. Request đi thẳng tới server test.</p>}
      <p>
        <label>
          <input
            type="checkbox"
            checked={broken}
            onChange={(event) => uiStore.set({ broken: event.target.checked })}
          />{' '}
          Dùng bản UI bị lỗi (xóa thất bại vẫn mất dòng)
        </label>
      </p>
      <p>
        Request thật tới server: <b data-testid="counter">{count ?? '—'}</b>{' '}
        <button type="button" onClick={() => fetch('/__test/reset', { method: 'POST' })}>
          Đặt lại server test
        </button>
      </p>
    </footer>
  )
}
