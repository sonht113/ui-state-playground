import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import type { User } from '../../shared/users.ts'
import { request } from '../api.ts'
import { Avatar, Result } from '../ui.tsx'
import { UserForm } from './UserForm.tsx'

const date = new Intl.DateTimeFormat('vi', { dateStyle: 'medium', timeZone: 'UTC' })

export function UserDetail() {
  const { id } = useParams()
  const [editing, setEditing] = useState(false)
  const query = useQuery({
    queryKey: ['users', 'detail', id],
    queryFn: () => request<User>(`/api/users/${id}`),
  })

  return (
    <>
      <p>
        <Link to="/users">← Danh sách</Link>
      </p>
      <Result query={query}>
        {(user) => (
          <>
            <h1>
              <Avatar user={user} />
              {user.name}
            </h1>
            <dl>
              <dt>Mã</dt>
              <dd>{user.id}</dd>
              <dt>Vai trò</dt>
              <dd>{user.role}</dd>
              <dt>Email</dt>
              <dd>{user.email}</dd>
              <dt>Tham gia</dt>
              <dd>{date.format(new Date(user.joinedAt))}</dd>
              <dt>Trạng thái</dt>
              <dd>{user.active ? 'Đang hoạt động' : 'Tạm khóa'}</dd>
            </dl>
            {editing ? (
              <UserForm user={user} onClose={() => setEditing(false)} />
            ) : (
              <button type="button" onClick={() => setEditing(true)}>
                Sửa
              </button>
            )}
          </>
        )}
      </Result>
    </>
  )
}
