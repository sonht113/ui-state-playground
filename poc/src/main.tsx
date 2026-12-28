import { type ComponentType, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useStore } from './store.ts'
import { loadUsers, usersStore } from './users.ts'

function App({ Panel }: { Panel: ComponentType | null }) {
  const { status, users } = useStore(usersStore)
  useEffect(() => {
    loadUsers().catch(() => {})
  }, [])

  return (
    <main style={{ fontFamily: 'system-ui', maxWidth: 640, margin: '48px auto', padding: '0 16px' }}>
      <h1>Thành viên</h1>
      {status === 'loading' && <p>Đang tải…</p>}
      {status === 'error' && <p role="alert">Không tải được danh sách.</p>}
      {status === 'ready' && users.length === 0 && <p>Chưa có thành viên.</p>}
      <ul>{users.map((user) => <li key={user.id}>{user.id} · {user.name}</li>)}</ul>
      <button type="button" onClick={() => loadUsers().catch(() => {})}>Tải lại danh sách</button>
      {Panel ? <Panel /> : <p>Mock đang tắt. Request đi thẳng tới server test.</p>}
      {import.meta.env.VITE_PLAYGROUND === '1' && <Counter />}
    </main>
  )
}

function Counter() {
  const [count, setCount] = useState<number | null>(null)
  const read = async (method: 'GET' | 'DELETE') => {
    const response = await fetch('/__test/counter', { method })
    setCount(((await response.json()) as { apiRequests: number }).apiRequests)
  }
  useEffect(() => {
    const timer = setInterval(() => read('GET').catch(() => setCount(null)), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <p>
      Request thật tới server: <b data-testid="counter">{count ?? '—'}</b>{' '}
      <button type="button" onClick={() => read('DELETE')}>Đặt về 0</button>
    </p>
  )
}

const root = createRoot(document.getElementById('root')!)
try {
  let Panel: ComponentType | null = null
  if (import.meta.env.VITE_PLAYGROUND === '1' && !new URLSearchParams(location.search).has('real')) {
    const { startMock } = await import('./playground/mock.ts')
    await startMock()
    Panel = (await import('./playground/Panel.tsx')).Panel
  }
  root.render(<App Panel={Panel} />)
} catch (error) {
  // Never fall back to the real API when the mock could not start.
  root.render(<p role="alert">Không khởi động được mock, app test đã dừng. {String(error)}</p>)
}
