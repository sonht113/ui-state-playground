import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { call, queryClient, reload, useSave } from '../api.ts'
import { Icon } from '../Icon.tsx'
import type { Order, OrderChange } from '../types.ts'
import { Blank, Dialog, Failure, Loading, money, Pill, Problem, say, when } from '../ui.tsx'

const REASONS = ['Khách đổi ý', 'Hết hàng', 'Không liên lạc được với khách']

/** What comes after each status, and how the button and the messages call it. */
const NEXT = {
  new: { status: 'shipping', button: 'Xác nhận đơn', what: 'xác nhận đơn' },
  shipping: { status: 'done', button: 'Khách đã nhận', what: 'ghi nhận giao hàng' },
} as const

export function OrderDetail({ canEdit }: { canEdit: boolean }) {
  const { id = '' } = useParams()
  const { data, error, refetch } = useQuery({
    queryKey: ['orders', 'one', id],
    queryFn: ({ signal }) => call<Order>(`/orders/${id}`, { signal }),
  })
  return (
    <>
      <Link to="/orders" className="back">
        <Icon name="back" />
        Đơn hàng
      </Link>
      {error?.status === 404 ? (
        <Blank title={`Không tìm thấy đơn #${id}`}>
          <p>Đơn có thể đã bị xóa.</p>
        </Blank>
      ) : error ? (
        <Failure what="đơn hàng này" error={error} onRetry={refetch} />
      ) : data ? (
        // Another order starts without what was typed for this one.
        <Detail key={id} order={data} canEdit={canEdit} onReload={refetch} />
      ) : (
        <Loading what="đơn hàng" lines={6} />
      )}
    </>
  )
}

type DetailProps = { order: Order; canEdit: boolean; onReload: () => unknown }

function Detail({ order, canEdit, onReload }: DetailProps) {
  const { id, customer, phone, lines, discount, total, status, history } = order
  const [isCancelling, setCancelling] = useState(false)
  const send = (input: OrderChange) => call<Order>(`/orders/${id}`, { method: 'PATCH', input })
  const onSaved = (saved: Order) => {
    queryClient.setQueryData(['orders', 'one', String(id)], saved)
    return reload('orders', 'sales')
  }
  const advance = useSave(send, onSaved)
  const next = status === 'new' || status === 'shipping' ? NEXT[status] : undefined

  return (
    <>
      <div className="title">
        <h1>
          Đơn #{id} <Pill status={status} />
        </h1>
        {canEdit && next && (
          <div className="actions">
            {status === 'new' && (
              <button type="button" onClick={() => setCancelling(true)}>
                Hủy đơn
              </button>
            )}
            <button
              type="button"
              className="main"
              disabled={advance.isPending}
              onClick={() => advance.mutate({ status: next.status })}
            >
              {advance.isPending ? 'Đang lưu…' : next.button}
            </button>
          </div>
        )}
      </div>

      {advance.error?.status === 409 ? (
        <div role="alert" className="notice">
          <p>
            <b>{String(advance.error.details.by ?? 'Người khác')} vừa sửa đơn này.</b> Xem bản mới
            nhất rồi làm lại.
          </p>
          <button
            type="button"
            onClick={() => {
              advance.reset()
              void onReload()
            }}
          >
            Tải bản mới
          </button>
        </div>
      ) : (
        <Problem
          what={next?.what ?? 'lưu đơn'}
          error={advance.error}
          onRetry={() => advance.variables && advance.mutate(advance.variables)}
        />
      )}

      <div className="detail">
        <section className="card" aria-label="Sản phẩm trong đơn">
          <h2>Sản phẩm</h2>
          <ul className="short">
            {lines.map(({ productId, name, price, quantity }) => (
              <li key={productId}>
                <span>
                  <b>{name}</b>
                  <small>
                    {money(price)} × {quantity}
                  </small>
                </span>
                <span className="number">{money(price * quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="sums">
            {discount > 0 && (
              <div>
                <dt>Giảm giá</dt>
                <dd>−{money(discount)}</dd>
              </div>
            )}
            <div>
              <dt>Tổng cộng</dt>
              <dd>
                <b>{money(total)}</b>
              </dd>
            </div>
          </dl>
        </section>
        <section className="card long" aria-label="Khách hàng">
          <h2>Khách hàng</h2>
          <p className="buyer">
            <b>{customer}</b>
            <span>{phone}</span>
          </p>
          <Note key={order.note} note={order.note} {...{ canEdit, send, onSaved }} />
        </section>
        <section className="card" aria-label="Lịch sử">
          <h2>Lịch sử</h2>
          <ol className="history">
            {history.toReversed().map(({ at, what, by }) => (
              <li key={`${at} ${what}`}>
                <b>{what}</b>
                <small>
                  {when(at)} · {by}
                </small>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {isCancelling && (
        <Cancel id={id} send={send} onSaved={onSaved} onClose={() => setCancelling(false)} />
      )}
    </>
  )
}

type Saving = {
  send: (input: OrderChange) => Promise<Order>
  onSaved: (order: Order) => unknown
}

function Note({ note, canEdit, send, onSaved }: Saving & { note: string; canEdit: boolean }) {
  const save = useSave(send, async (order) => {
    await onSaved(order)
    say('Đã lưu ghi chú.')
  })
  if (!canEdit) return note ? <p className="muted">{note}</p> : null
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate({ note: String(new FormData(event.currentTarget).get('note')).trim() })
      }}
    >
      <label>
        Ghi chú nội bộ
        <textarea name="note" rows={3} defaultValue={note} />
      </label>
      <Problem what="lưu ghi chú" error={save.error} />
      <button type="submit" disabled={save.isPending}>
        {save.isPending ? 'Đang lưu…' : 'Lưu ghi chú'}
      </button>
    </form>
  )
}

function Cancel({ id, send, onSaved, onClose }: Saving & { id: number; onClose: () => void }) {
  const cancel = useSave(send, (order) => {
    onClose()
    say(`Đã hủy đơn #${id}.`)
    return onSaved(order)
  })
  return (
    <Dialog title={`Hủy đơn #${id}?`} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const reason = String(new FormData(event.currentTarget).get('reason'))
          cancel.mutate({ status: 'cancelled', reason })
        }}
      >
        <fieldset>
          <legend>Lý do hủy</legend>
          {REASONS.map((reason, at) => (
            <label key={reason} className="choice">
              <input type="radio" name="reason" value={reason} defaultChecked={at === 0} />
              {reason}
            </label>
          ))}
        </fieldset>
        <Problem what="hủy đơn" error={cancel.error} />
        <div className="actions">
          <button type="button" onClick={onClose}>
            Giữ đơn
          </button>
          <button type="submit" className="main danger" disabled={cancel.isPending}>
            {cancel.isPending ? 'Đang hủy…' : 'Hủy đơn này'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
