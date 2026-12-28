import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import type { User } from '../../shared/users.ts'
import { request } from '../api.ts'
import { Result } from '../ui.tsx'

export function UserDetail() {
  const { id } = useParams()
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
            <h1>{user.name}</h1>
            <dl>
              <dt>Mã</dt>
              <dd>{user.id}</dd>
              <dt>Vai trò</dt>
              <dd>{user.role}</dd>
              <dt>Email</dt>
              <dd>{user.email}</dd>
              <dt>Trạng thái</dt>
              <dd>{user.active ? 'Đang hoạt động' : 'Tạm khóa'}</dd>
            </dl>
          </>
        )}
      </Result>
    </>
  )
}
