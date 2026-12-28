import { useQuery } from '@tanstack/react-query'
import type { Role } from '../../shared/users.ts'
import { request } from '../api.ts'
import { Result } from '../ui.tsx'

export function Overview() {
  const total = useQuery({
    queryKey: ['stats', 'total'],
    queryFn: () => request<{ total: number; active: number }>('/api/stats/total'),
  })
  const roles = useQuery({
    queryKey: ['stats', 'roles'],
    queryFn: () => request<{ role: Role; count: number }[]>('/api/stats/roles'),
  })
  const activities = useQuery({
    queryKey: ['activities'],
    queryFn: () => request<{ id: number; text: string }[]>('/api/activities'),
  })

  return (
    <>
      <h1>Tổng quan</h1>
      <div className="cards">
        <section aria-label="Thành viên">
          <h2>Thành viên</h2>
          <Result query={total}>
            {(data) => (
              <p>
                <b className="big">{data.total}</b> người, {data.active} đang hoạt động
              </p>
            )}
          </Result>
        </section>
        <section aria-label="Vai trò">
          <h2>Vai trò</h2>
          <Result query={roles}>
            {(data) => (
              <ul>
                {data.map(({ role, count }) => (
                  <li key={role}>
                    {role}: {count}
                  </li>
                ))}
              </ul>
            )}
          </Result>
        </section>
        <section aria-label="Hoạt động">
          <h2>Hoạt động mới</h2>
          <Result query={activities}>
            {(data) => (
              <ul>
                {data.map(({ id, text }) => (
                  <li key={id}>{text}</li>
                ))}
              </ul>
            )}
          </Result>
        </section>
      </div>
    </>
  )
}
