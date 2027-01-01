import { useQuery } from '@tanstack/react-query'
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { call } from '../api.ts'
import { Icon } from '../Icon.tsx'
import type { OrderPage, Product, Sales } from '../types.ts'
import { Blank, Failure, Loading, money, shortMoney, when } from '../ui.tsx'

/** Each part loads on its own, so one that fails leaves the others alone. */
export function Overview() {
  return (
    <>
      <h1>Tổng quan</h1>
      <SalesCard />
      <div className="pair">
        <Waiting />
        <LowStock />
      </div>
    </>
  )
}

function SalesCard() {
  const { data, error, refetch } = useQuery({
    queryKey: ['sales'],
    queryFn: ({ signal }) => call<Sales>('/overview/sales', { signal }),
  })
  return (
    <section className="card sales" aria-label="Doanh thu">
      {error ? (
        <Failure what="doanh thu" error={error} onRetry={refetch} />
      ) : data ? (
        <>
          <div>
            <h2>Doanh thu 14 ngày</h2>
            <p className="hero">{money(data.total)}</p>
            <Change now={data.total} before={data.before} />
            <dl>
              <div>
                <dt>Số đơn</dt>
                <dd>{data.orders}</dd>
              </div>
              <div>
                <dt>Mỗi đơn</dt>
                <dd>{shortMoney(data.orders && data.total / data.orders)}</dd>
              </div>
              <div>
                <dt>Đã hủy</dt>
                <dd>{data.cancelled}</dd>
              </div>
            </dl>
          </div>
          <Bars days={data.days} />
        </>
      ) : (
        <Loading what="doanh thu" />
      )}
    </section>
  )
}

function Change({ now, before }: { now: number; before: number }) {
  if (!before) return <p className="muted">Chưa có gì để so sánh</p>
  const percent = Math.round((now / before - 1) * 100)
  return (
    <p className={percent < 0 ? 'change down' : 'change'}>
      <b>
        {percent < 0 ? '↓' : '↑'} {Math.abs(percent)}%
      </b>{' '}
      so với 14 ngày trước
    </p>
  )
}

/** A round number that no day goes over. */
function topOf(days: Sales['days']) {
  const most = Math.max(...days.map(({ total }) => total))
  const unit = 10 ** Math.floor(Math.log10(most || 1))
  return Math.ceil(most / unit) * unit || 1
}

const dayOf = new Intl.DateTimeFormat('vi', { weekday: 'short', day: '2-digit', month: '2-digit' })

function Bars({ days }: Pick<Sales, 'days'>) {
  const top = topOf(days)
  return (
    <figure className="bars">
      <span className="top">{top > 1 && shortMoney(top)}</span>
      <div className="plot" aria-hidden="true">
        {days.map(({ date, total, orders }) => (
          <div key={date} className="day">
            <i style={{ '--part': total / top } as CSSProperties} />
            <span>{new Date(date).getDate()}</span>
            <p className="tip">
              <b>{money(total)}</b>
              {dayOf.format(new Date(date))} · {orders} đơn
            </p>
          </div>
        ))}
      </div>
      <table className="hidden">
        <caption>Doanh thu từng ngày</caption>
        <tbody>
          {days.map(({ date, total, orders }) => (
            <tr key={date}>
              <th scope="row">{dayOf.format(new Date(date))}</th>
              <td>{money(total)}</td>
              <td>{orders} đơn</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

function Waiting() {
  const { data, error, refetch } = useQuery({
    queryKey: ['orders', 'waiting'],
    queryFn: ({ signal }) => call<OrderPage>('/orders?status=new&size=4', { signal }),
  })
  return (
    <section className="card" aria-label="Đơn chờ xác nhận">
      <h2>
        Đơn chờ xác nhận {!!data?.total && <span className="count">{data.total}</span>}
        <Link to="/orders?status=new">Xem hết</Link>
      </h2>
      {error ? (
        <Failure what="đơn hàng" error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading what="đơn chờ xác nhận" />
      ) : data.total ? (
        <ul className="short">
          {data.items.map(({ id, customer, total, createdAt }) => (
            <li key={id}>
              <Link to={`/orders/${id}`}>
                <span>
                  <b>{customer}</b>
                  <small>
                    #{id} · {when(createdAt)}
                  </small>
                </span>
                <span className="number">{money(total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Blank title="Không có đơn nào đang chờ" />
      )}
    </section>
  )
}

function LowStock() {
  const { data, error, refetch } = useQuery({
    queryKey: ['products', 'low'],
    queryFn: ({ signal }) => call<Product[]>('/products?stock=low', { signal }),
  })
  return (
    <section className="card" aria-label="Sắp hết hàng">
      <h2>
        Sắp hết hàng {!!data?.length && <span className="count">{data.length}</span>}
        <Link to="/products?stock=low">Xem hết</Link>
      </h2>
      {error ? (
        <Failure what="sản phẩm" error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading what="hàng sắp hết" />
      ) : data.length ? (
        <ul className="short">
          {data.slice(0, 4).map(({ id, name, sku, kind, stock }) => (
            <li key={id}>
              <span className="tile">
                <Icon name={kind} />
              </span>
              <span>
                <b>{name}</b>
                <small>{sku}</small>
              </span>
              <span className={stock ? 'number low' : 'number out'}>
                {stock ? `còn ${stock}` : 'hết'}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Blank title="Không có sản phẩm nào sắp hết" />
      )}
    </section>
  )
}
