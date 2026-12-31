import { useEffect, useState } from 'react'
import { cancelOrder, loadOrders, OFFLINE, useOrders, type Order } from './orders.ts'

const money = new Intl.NumberFormat('vi', { style: 'currency', currency: 'VND' })
const reload = () => void loadOrders()
const reason = (code: number) => (code === OFFLINE ? 'mất kết nối' : `HTTP ${code}`)

/** Turned off in the panel. */
const isOff = sessionStorage.getItem('playground:on') === '0'

export function App() {
  const state = useOrders()
  const [failed, setFailed] = useState<{ order: Order; code: number } | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  useEffect(() => {
    reload()
  }, [])
  // What failed belongs to the list that was shown then.
  useEffect(() => {
    if (state.status === 'loading') setFailed(null)
  }, [state.status])

  async function cancel(order: Order) {
    setBusy(order.id)
    setFailed(null)
    const code = await cancelOrder(order.id)
    if (code !== null) setFailed({ order, code })
    setBusy(null)
  }

  return (
    <main>
      <header>
        <h1>Đơn hàng</h1>
        {state.status === 'ready' && <span className="total">{state.orders.length} đơn</span>}
      </header>

      {failed && (
        <div role="alert" className="notice bad">
          {failed.code === 403
            ? `Bạn không có quyền hủy đơn của ${failed.order.customer}.`
            : `Chưa hủy được đơn của ${failed.order.customer} (${reason(failed.code)}).`}
          {failed.code !== 403 && (
            <button type="button" onClick={() => cancel(failed.order)}>
              Thử lại
            </button>
          )}
        </div>
      )}

      {state.status === 'loading' && (
        <ul aria-label="Đang tải đơn hàng">
          {[1, 2, 3].map((line) => (
            <li key={line} className="skeleton">
              <span />
              <span />
            </li>
          ))}
        </ul>
      )}
      {state.status === 'error' && (
        <div role="alert" className="blank">
          <b>
            {state.code === 403 ? 'Bạn không có quyền xem đơn hàng' : 'Không tải được đơn hàng'}
          </b>
          <p>
            {isOff
              ? 'Demo này không có API thật. Bấm nút Dữ liệu giả ở góc dưới để bật lại.'
              : state.code === 403
                ? 'Hãy nhờ quản trị viên cấp quyền.'
                : state.code === OFFLINE
                  ? 'Hãy kiểm tra kết nối mạng.'
                  : `Máy chủ báo lỗi ${state.code}.`}
          </p>
          <button type="button" onClick={reload}>
            Tải lại
          </button>
        </div>
      )}
      {state.status === 'ready' && state.orders.length === 0 && (
        <div className="blank">
          <b>Chưa có đơn hàng nào</b>
          <p>Đơn mới sẽ hiện ở đây.</p>
        </div>
      )}
      {state.orders.length > 0 && (
        <ul>
          {state.orders.map((order) => (
            <li key={order.id}>
              <div className="who">
                <b>{order.customer}</b>
                <span>
                  #{order.id} · {order.item}
                </span>
              </div>
              <div className="sum">
                <b>{money.format(order.total)}</b>
                <span className={order.paid ? 'paid' : 'unpaid'}>
                  {order.paid ? 'Đã thanh toán' : 'Chờ thanh toán'}
                </span>
              </div>
              <button type="button" disabled={busy === order.id} onClick={() => cancel(order)}>
                {busy === order.id ? 'Đang hủy…' : 'Hủy đơn'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
