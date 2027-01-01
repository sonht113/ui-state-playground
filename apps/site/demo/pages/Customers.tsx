import { useInfiniteQuery } from '@tanstack/react-query'
import { call } from '../api.ts'
import type { CustomerPage } from '../types.ts'
import { Avatar, Blank, Failure, Loading, money, Problem } from '../ui.tsx'

/** Grows by a page at a time. A page that fails leaves the ones before it. */
export function Customers() {
  const query = useInfiniteQuery({
    queryKey: ['customers', 'list'],
    queryFn: ({ pageParam, signal }) =>
      call<CustomerPage>(`/customers?cursor=${pageParam}`, { signal }),
    initialPageParam: 0,
    getNextPageParam: ({ nextCursor }) => nextCursor,
  })
  const { data, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = query
  const shown = data?.pages.flatMap(({ items }) => items) ?? []
  const total = data?.pages[0]?.total ?? 0

  return (
    <>
      <div className="title">
        <h1>Khách hàng</h1>
        {total > 0 && <span className="muted">{total} người</span>}
      </div>
      {!data ? (
        error ? (
          <Failure what="khách hàng" error={error} onRetry={refetch} />
        ) : (
          <Loading what="khách hàng" lines={8} />
        )
      ) : total === 0 ? (
        <Blank title="Chưa có khách hàng nào">
          <p>Khách đặt đơn đầu tiên sẽ hiện ở đây.</p>
        </Blank>
      ) : (
        <>
          <ul className="rows customers">
            {shown.map(({ id, name, email, phone, avatar, orders, spent }) => (
              <li key={id}>
                <Avatar name={name} image={avatar} />
                <span className="what">
                  <b>{name}</b>
                  <small>
                    {phone} · {email}
                  </small>
                </span>
                <span className="number">
                  {money(spent)}
                  <small>{orders} đơn</small>
                </span>
              </li>
            ))}
          </ul>
          <div className="more">
            <Problem what="tải thêm khách" error={error} onRetry={() => void fetchNextPage()} />
            {!error && hasNextPage && (
              <button
                type="button"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
              >
                {isFetchingNextPage
                  ? 'Đang tải…'
                  : `Xem thêm ${Math.min(12, total - shown.length)} khách`}
              </button>
            )}
          </div>
        </>
      )}
    </>
  )
}
