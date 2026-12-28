import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { HttpError } from './api.ts'

export const describe = (error: Error) =>
  error instanceof HttpError && error.status === 403
    ? 'Bạn không có quyền thực hiện (403).'
    : `Có lỗi xảy ra (${error.message}).`

export function Result<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>
  children: (data: T) => ReactNode
}) {
  if (query.isPending) return <p className="muted">Đang tải…</p>
  if (query.isError) {
    return (
      <p role="alert">
        {describe(query.error)}{' '}
        <button type="button" onClick={() => query.refetch()}>
          Tải lại
        </button>
      </p>
    )
  }
  return children(query.data)
}
