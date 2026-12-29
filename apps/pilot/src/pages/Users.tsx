import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PAGE_SIZE, type UserPage } from '../../shared/users.ts'
import { request, useDeleteUser, USERS_LIST } from '../api.ts'
import { Avatar, describe, Result } from '../ui.tsx'
import { UserForm } from './UserForm.tsx'

export function Users() {
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page')) || 1
  const search = params.toString()
  const query = useQuery({
    queryKey: [...USERS_LIST, search],
    queryFn: () => request<UserPage>(`/api/users${search && `?${search}`}`),
    placeholderData: keepPreviousData,
  })
  const remove = useDeleteUser()
  const [adding, setAdding] = useState(false)

  const update = (name: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    if (name !== 'page') next.delete('page')
    setParams(next, { replace: name === 'q' })
  }

  return (
    <>
      <h1>Thành viên</h1>
      <div className="filters">
        <label>
          Tìm theo tên{' '}
          <input
            type="search"
            value={params.get('q') ?? ''}
            onChange={(event) => update('q', event.target.value)}
          />
        </label>
        <label>
          Vai trò{' '}
          <select
            value={params.get('role') ?? ''}
            onChange={(event) => update('role', event.target.value)}
          >
            <option value="">Tất cả</option>
            <option value="owner">owner</option>
            <option value="admin">admin</option>
            <option value="member">member</option>
          </select>
        </label>
        <button type="button" onClick={() => setAdding(true)}>
          Thêm thành viên
        </button>
      </div>
      {adding && <UserForm onClose={() => setAdding(false)} />}
      {remove.isError && (
        <p role="alert">
          Không xóa được {remove.variables.name}. {describe(remove.error)}{' '}
          <button type="button" onClick={() => remove.mutate(remove.variables)}>
            Thử lại
          </button>
        </p>
      )}
      <Result query={query}>
        {({ items, total }) => (
          <>
            <p data-testid="total">{total} thành viên</p>
            {total === 0 ? (
              <p className="muted">Không có thành viên nào.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Tên</th>
                    <th>Vai trò</th>
                    <th>Email</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <Avatar user={user} />
                        <Link to={`/users/${user.id}`}>{user.name}</Link>
                      </td>
                      <td>{user.role}</td>
                      <td>{user.email}</td>
                      <td>
                        <button
                          type="button"
                          aria-label={`Xóa ${user.name}`}
                          onClick={() => remove.mutate({ id: user.id, name: user.name })}
                        >
                          Xóa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <nav aria-label="Phân trang" className="pager">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => update('page', String(page - 1))}
              >
                Trang trước
              </button>
              <span>Trang {page}</span>
              <button
                type="button"
                disabled={page * PAGE_SIZE >= total}
                onClick={() => update('page', String(page + 1))}
              >
                Trang sau
              </button>
            </nav>
          </>
        )}
      </Result>
    </>
  )
}
