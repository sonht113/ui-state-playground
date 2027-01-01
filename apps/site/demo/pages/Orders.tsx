import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useRef } from 'react'
import { Link, useSearchParams } from 'react-router'
import { call } from '../api.ts'
import { Icon } from '../Icon.tsx'
import type { OrderPage, Status } from '../types.ts'
import { Blank, Failure, Loading, money, Pill, STATUSES, when } from '../ui.tsx'

const TABS = { all: 'Tất cả', ...STATUSES }

export function Orders({ canEdit }: { canEdit: boolean }) {
  // In the address, so that going back from an order shows the same list.
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page') ?? 1)
  const query = params.toString()
  const { data, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['orders', 'list', query],
    queryFn: ({ signal }) => call<OrderPage>(`/orders?${query}`, { signal }),
    placeholderData: keepPreviousData,
  })

  const change = (next: Record<string, string>) =>
    setParams(
      (now) => {
        const all = { ...Object.fromEntries(now), page: '', ...next }
        return Object.entries(all).filter(([, value]) => value)
      },
      { replace: true },
    )

  const search = useRef<HTMLInputElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const isFiltered = params.has('q') || params.has('status')
  const last = data ? Math.ceil(data.total / data.size) : 1

  return (
    <>
      <div className="title">
        <h1>Đơn hàng</h1>
        {canEdit && (
          <Link to="/orders/new" className="button main">
            <Icon name="plus" />
            Tạo đơn
          </Link>
        )}
      </div>

      <div className="filters">
        <input
          ref={search}
          type="search"
          aria-label="Tìm đơn hàng"
          placeholder="Tìm theo mã đơn, tên khách, số điện thoại"
          defaultValue={params.get('q') ?? ''}
          onChange={({ target: { value } }) => {
            clearTimeout(timer.current)
            timer.current = setTimeout(() => change({ q: value.trim() }), 300)
          }}
        />
        <div role="group" aria-label="Trạng thái" className="tabs">
          {Object.entries(TABS).map(([status, name]) => (
            <button
              key={status}
              type="button"
              aria-pressed={(params.get('status') ?? 'all') === status}
              onClick={() => change({ status: status === 'all' ? '' : status })}
            >
              {name}
              {data && <span className="count">{data.counts[status as Status | 'all']}</span>}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <Failure what="đơn hàng" error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading what="đơn hàng" lines={8} />
      ) : data.total === 0 && isFiltered ? (
        <Blank title="Không có đơn nào khớp">
          <p>Thử tìm tên khác hoặc chọn trạng thái khác.</p>
          <button
            type="button"
            onClick={() => {
              if (search.current) search.current.value = ''
              change({ q: '', status: '' })
            }}
          >
            Bỏ bộ lọc
          </button>
        </Blank>
      ) : data.total === 0 ? (
        <Blank title="Chưa có đơn hàng nào">
          <p>Đơn mới sẽ hiện ở đây.</p>
          {canEdit && (
            <Link to="/orders/new" className="button">
              Tạo đơn đầu tiên
            </Link>
          )}
        </Blank>
      ) : (
        <>
          <ul className="rows orders" aria-busy={isPlaceholderData}>
            {data.items.map(({ id, customer, lines, status, total, createdAt }) => (
              <li key={id}>
                <Link to={`/orders/${id}`}>
                  <span className="what">
                    <b>{customer}</b>
                    <small>
                      {lines[0]?.name}
                      {lines.length > 1 && ` +${lines.length - 1} món`}
                    </small>
                  </span>
                  <span className="when">
                    #{id}
                    <small>{when(createdAt)}</small>
                  </span>
                  <Pill status={status} />
                  <span className="number">{money(total)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <nav className="pager" aria-label="Trang">
            <span>
              {(page - 1) * data.size + 1} đến {Math.min(page * data.size, data.total)} trong{' '}
              {data.total} đơn
            </span>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => change({ page: String(page - 1) })}
            >
              Trang trước
            </button>
            <button
              type="button"
              disabled={page >= last}
              onClick={() => change({ page: String(page + 1) })}
            >
              Trang sau
            </button>
          </nav>
        </>
      )}
    </>
  )
}
