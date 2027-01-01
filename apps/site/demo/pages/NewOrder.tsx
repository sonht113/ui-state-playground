import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { call, reload, useSave } from '../api.ts'
import { Icon } from '../Icon.tsx'
import type { Coupon, CustomerPage, Order, OrderInput, Product } from '../types.ts'
import { Failure, Loading, money, Problem, say } from '../ui.tsx'

export function NewOrder() {
  const navigate = useNavigate()
  const customers = useQuery({
    queryKey: ['customers', 'all'],
    queryFn: ({ signal }) => call<CustomerPage>('/customers?size=100', { signal }),
  })
  const products = useQuery({
    queryKey: ['products', 'list', ''],
    queryFn: ({ signal }) => call<Product[]>('/products', { signal }),
  })
  const [customerId, setCustomerId] = useState('')
  /** How many of each product, by id. */
  const [wanted, setWanted] = useState<ReadonlyMap<number, number>>(new Map())
  const [coupon, setCoupon] = useState<Coupon | null>(null)
  const [isChecked, setChecked] = useState(false)

  const create = useSave(
    (input: OrderInput) => call<Order>('/orders', { method: 'POST', input }),
    async ({ id }) => {
      await reload('orders', 'sales')
      say(`Đã tạo đơn #${id}.`)
      await navigate(`/orders/${id}`)
    },
  )

  const lines = [...wanted].flatMap(([id, quantity]) => {
    const product = products.data?.find((item) => item.id === id)
    return product ? [{ product, quantity }] : []
  })
  const sum = lines.reduce((total, { product, quantity }) => total + product.price * quantity, 0)
  const discount = (sum * (coupon?.percent ?? 0)) / 100
  const { details } = create.error ?? {}
  const soldOut = details?.code === 'OUT_OF_STOCK' ? details : undefined

  const order = (id: number, quantity: number) => {
    const next = new Map(wanted)
    if (quantity > 0) next.set(id, quantity)
    else next.delete(id)
    setWanted(next)
    if (soldOut) create.reset()
  }

  return (
    <>
      <Link to="/orders" className="back">
        <Icon name="back" />
        Đơn hàng
      </Link>
      <h1>Tạo đơn</h1>
      <form
        className="detail"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          setChecked(true)
          if (!customerId || !lines.length) return
          create.mutate({
            customerId: Number(customerId),
            lines: lines.map(({ product, quantity }) => ({ productId: product.id, quantity })),
            coupon: coupon?.id,
          })
        }}
      >
        <section className="card long" aria-label="Sản phẩm">
          <h2>Sản phẩm</h2>
          {products.error ? (
            <Failure what="sản phẩm" error={products.error} onRetry={products.refetch} />
          ) : !products.data ? (
            <Loading what="sản phẩm" />
          ) : (
            <>
              {lines.length > 0 && (
                <ul className="short">
                  {lines.map(({ product: { id, name, price, stock }, quantity }) => (
                    <li key={id}>
                      <span>
                        <b>{name}</b>
                        <small>{money(price)}</small>
                        {soldOut?.productId === id && (
                          <small role="alert" className="wrong">
                            Vừa có người mua, chỉ còn {String(soldOut.left)} cái.
                          </small>
                        )}
                      </span>
                      <span className="stepper">
                        <button
                          type="button"
                          aria-label={`Bớt ${name}`}
                          onClick={() => order(id, quantity - 1)}
                        >
                          <Icon name="minus" />
                        </button>
                        <output>{quantity}</output>
                        <button
                          type="button"
                          aria-label={`Thêm ${name}`}
                          disabled={quantity >= stock}
                          onClick={() => order(id, quantity + 1)}
                        >
                          <Icon name="plus" />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <label>
                Thêm sản phẩm
                <select
                  value=""
                  aria-invalid={isChecked && !lines.length}
                  onChange={({ target }) => order(Number(target.value), 1)}
                >
                  <option value="" disabled>
                    {products.data.length ? 'Chọn sản phẩm' : 'Tiệm chưa có sản phẩm nào'}
                  </option>
                  {products.data.map(({ id, name, price, stock }) => (
                    <option key={id} value={id} disabled={!stock || wanted.has(id)}>
                      {name}, {stock ? money(price) : 'hết hàng'}
                    </option>
                  ))}
                </select>
              </label>
              {isChecked && !lines.length && <p className="wrong">Chọn ít nhất một sản phẩm.</p>}
            </>
          )}
        </section>

        <section className="card" aria-label="Khách hàng">
          <h2>Khách hàng</h2>
          {customers.error ? (
            <Failure what="khách hàng" error={customers.error} onRetry={customers.refetch} />
          ) : !customers.data ? (
            <Loading what="khách hàng" lines={1} />
          ) : (
            <label>
              Người mua
              <select
                value={customerId}
                aria-invalid={isChecked && !customerId}
                onChange={({ target }) => setCustomerId(target.value)}
              >
                <option value="" disabled>
                  {customers.data.total ? 'Chọn khách' : 'Chưa có khách nào'}
                </option>
                {customers.data.items.map(({ id, name, phone }) => (
                  <option key={id} value={id}>
                    {name}, {phone}
                  </option>
                ))}
              </select>
            </label>
          )}
          {isChecked && !customerId && <p className="wrong">Chọn người mua.</p>}
        </section>

        <section className="card" aria-label="Thanh toán">
          <h2>Thanh toán</h2>
          <Code onCoupon={setCoupon} />
          <dl className="sums">
            <div>
              <dt>Tạm tính</dt>
              <dd>{money(sum)}</dd>
            </div>
            {discount > 0 && (
              <div>
                <dt>Giảm {coupon?.percent}%</dt>
                <dd>−{money(discount)}</dd>
              </div>
            )}
            <div>
              <dt>Tổng cộng</dt>
              <dd>
                <b>{money(sum - discount)}</b>
              </dd>
            </div>
          </dl>
          {soldOut ? (
            <p className="wrong">Có sản phẩm không đủ hàng. Giảm số lượng rồi tạo lại.</p>
          ) : (
            <Problem what="tạo đơn" error={create.error} />
          )}
          <button type="submit" className="main" disabled={create.isPending || !products.data}>
            {create.isPending ? 'Đang tạo…' : 'Tạo đơn'}
          </button>
        </section>
      </form>
    </>
  )
}

function Code({ onCoupon }: { onCoupon: (coupon: Coupon | null) => void }) {
  const [code, setCode] = useState('')
  const { mutate, reset, isPending, error } = useSave(
    (wanted: string) => call<Coupon>(`/coupons/${encodeURIComponent(wanted.toUpperCase())}`),
    onCoupon,
  )
  const check = () => code.trim() && mutate(code.trim())
  return (
    <div className="coupon">
      <label htmlFor="coupon">Mã giảm giá</label>
      <span className="together">
        <input
          id="coupon"
          readOnly={isPending}
          value={code}
          placeholder="GOCMAY10"
          onChange={({ target }) => {
            setCode(target.value)
            onCoupon(null)
            reset()
          }}
          onKeyDown={(event) => {
            // It is for this field, not for the whole order.
            if (event.key !== 'Enter') return
            event.preventDefault()
            check()
          }}
        />
        <button type="button" disabled={isPending || !code.trim()} onClick={check}>
          {isPending ? 'Đang xem…' : 'Áp dụng'}
        </button>
      </span>
      {error && (
        <p role="alert" className="wrong">
          {error.status === 404
            ? 'Không có mã này. Kiểm tra lại chữ và số.'
            : 'Chưa kiểm tra được mã. Bấm Áp dụng lần nữa.'}
        </p>
      )}
    </div>
  )
}
