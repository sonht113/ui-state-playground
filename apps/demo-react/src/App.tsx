import { useEffect, useState } from 'react'
import { useStore } from './store.ts'
import { deleteUser, loadUsers, usersStore, type User } from './users.ts'

export function App() {
  const { status, users } = useStore(usersStore)
  const [deleting, setDeleting] = useState<number | null>(null)
  const [failed, setFailed] = useState<User | null>(null)
  useEffect(() => {
    loadUsers().catch(() => {})
  }, [])

  const remove = async (user: User) => {
    setDeleting(user.id)
    setFailed(null)
    try {
      await deleteUser(user.id)
    } catch {
      setFailed(user)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <main
      style={{ fontFamily: 'system-ui', maxWidth: 640, margin: '48px auto 0', padding: '0 16px' }}
    >
      <h1>Thành viên</h1>
      {status === 'loading' && <p>Đang tải…</p>}
      {status === 'error' && <p role="alert">Không tải được danh sách.</p>}
      {status === 'ready' && users.length === 0 && <p>Chưa có thành viên.</p>}
      {failed && (
        <p role="alert">
          Không xóa được {failed.name}.{' '}
          <button type="button" onClick={() => remove(failed)}>
            Thử lại
          </button>
        </p>
      )}
      <ul>
        {users.map((user) => (
          <li key={user.id}>
            <span>
              {user.id} · {user.name}
            </span>{' '}
            <button
              type="button"
              aria-label={`Xóa ${user.name}`}
              disabled={deleting !== null}
              onClick={() => remove(user)}
            >
              Xóa
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => loadUsers().catch(() => {})}>
        Tải lại danh sách
      </button>
    </main>
  )
}
