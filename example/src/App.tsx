import { useEffect } from 'react'
import { loadTasks, useTasks } from './tasks'

export function App() {
  const state = useTasks()
  useEffect(() => {
    loadTasks()
  }, [])

  return (
    <main style={{ fontFamily: 'system-ui', maxWidth: 640, margin: '48px auto', padding: 16 }}>
      <h1>Việc cần làm</h1>
      {state.status === 'loading' && <p>Đang tải…</p>}
      {state.status === 'error' && (
        <p role="alert">
          Không tải được danh sách.{' '}
          <button type="button" onClick={loadTasks}>
            Thử lại
          </button>
        </p>
      )}
      {state.status === 'ready' && state.tasks.length === 0 && <p>Chưa có việc nào.</p>}
      {state.status === 'ready' && (
        <ul>
          {state.tasks.map((task) => (
            <li key={task.id}>{task.title}</li>
          ))}
        </ul>
      )}
    </main>
  )
}
