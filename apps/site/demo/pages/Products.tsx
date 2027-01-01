import { useMutation, useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { call, currentRun, queryClient, reload, useSave } from '../api.ts'
import { Icon } from '../Icon.tsx'
import { LOW_STOCK, type Kind, type Product } from '../types.ts'
import { Blank, Dialog, Failure, Loading, money, Problem, say } from '../ui.tsx'

const KINDS: Record<Kind, string> = {
  keyboard: 'Bàn phím',
  mouse: 'Chuột',
  screen: 'Màn hình',
  headphones: 'Tai nghe',
  lamp: 'Đèn',
  stand: 'Giá đỡ',
  speaker: 'Loa',
  hub: 'Hub',
  mat: 'Thảm',
}

export function Products({ canEdit }: { canEdit: boolean }) {
  const [params, setParams] = useSearchParams()
  const isLow = params.get('stock') === 'low'
  const [isAdding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<Product | null>(null)
  const { data, error, refetch } = useQuery({
    queryKey: ['products', 'list', isLow ? 'low' : ''],
    queryFn: ({ signal }) => call<Product[]>(`/products${isLow ? '?stock=low' : ''}`, { signal }),
  })

  return (
    <>
      <div className="title">
        <h1>Sản phẩm</h1>
        {canEdit && (
          <button type="button" className="main" onClick={() => setAdding(true)}>
            <Icon name="plus" />
            Thêm sản phẩm
          </button>
        )}
      </div>
      <div className="filters">
        <div role="group" aria-label="Lọc sản phẩm" className="tabs">
          <button type="button" aria-pressed={!isLow} onClick={() => setParams({})}>
            Tất cả
          </button>
          <button type="button" aria-pressed={isLow} onClick={() => setParams({ stock: 'low' })}>
            Còn từ {LOW_STOCK} cái trở xuống
          </button>
        </div>
      </div>

      {error ? (
        <Failure what="sản phẩm" error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading what="sản phẩm" lines={8} />
      ) : data.length ? (
        <ul className="rows products">
          {data.map((product) => (
            <li key={product.id}>
              <span className="tile">
                <Icon name={product.kind} />
              </span>
              <span className="what">
                <b>{product.name}</b>
                <small>
                  {product.sku} · {money(product.price)}
                </small>
              </span>
              <Stock product={product} canEdit={canEdit} />
              {canEdit && (
                <button
                  type="button"
                  className="quiet"
                  aria-label={`Xóa ${product.name}`}
                  title="Xóa sản phẩm"
                  onClick={() => setRemoving(product)}
                >
                  <Icon name="trash" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : isLow ? (
        <Blank title="Sản phẩm nào cũng còn đủ hàng" />
      ) : (
        <Blank title="Chưa có sản phẩm nào">
          <p>Thêm sản phẩm đầu tiên để bắt đầu bán.</p>
        </Blank>
      )}

      {isAdding && <Add onClose={() => setAdding(false)} />}
      {removing && <Remove product={removing} onClose={() => setRemoving(null)} />}
    </>
  )
}

/** Shows the new number at once, and the old one again when it could not be saved. */
function useStock({ id, name }: Product) {
  return useMutation({
    mutationKey: ['stock'],
    mutationFn: (stock: number) =>
      call<Product>(`/products/${id}`, { method: 'PATCH', input: { stock } }),
    onMutate: async (stock) => {
      const lists = { queryKey: ['products'] }
      await queryClient.cancelQueries(lists)
      const before = queryClient.getQueriesData<Product[]>(lists)
      queryClient.setQueriesData<Product[]>(lists, (all) =>
        all?.map((item) => (item.id === id ? { ...item, stock } : item)),
      )
      return { before, run: currentRun() }
    },
    onError: (_, __, saved) => {
      // Another scenario has loaded its own numbers by now.
      if (saved?.run !== currentRun()) return
      for (const [key, all] of saved.before) queryClient.setQueryData(key, all)
      say(`Chưa lưu được tồn kho của ${name}. Số cũ đã được đưa về.`, true)
    },
    // Only the last one: an earlier answer does not know about the clicks after it.
    onSettled: () =>
      queryClient.isMutating({ mutationKey: ['stock'] }) === 1 ? reload('products') : undefined,
  })
}

function Stock({ product, canEdit }: { product: Product; canEdit: boolean }) {
  const { name, stock } = product
  const { mutate } = useStock(product)
  const state = stock === 0 ? 'out' : stock <= LOW_STOCK ? 'low' : ''
  return (
    <span className={`stock ${state}`}>
      <small>{stock === 0 ? 'Hết hàng' : stock <= LOW_STOCK ? 'Sắp hết' : 'Còn hàng'}</small>
      {canEdit ? (
        <span className="stepper">
          <button
            type="button"
            aria-label={`Bớt một ${name}`}
            disabled={stock === 0}
            onClick={() => mutate(stock - 1)}
          >
            <Icon name="minus" />
          </button>
          <output aria-label={`Tồn kho ${name}`}>{stock}</output>
          <button type="button" aria-label={`Thêm một ${name}`} onClick={() => mutate(stock + 1)}>
            <Icon name="plus" />
          </button>
        </span>
      ) : (
        <output aria-label={`Tồn kho ${name}`}>{stock}</output>
      )}
    </span>
  )
}

function Add({ onClose }: { onClose: () => void }) {
  const form = useRef<HTMLFormElement>(null)
  const save = useSave(
    (input: Omit<Product, 'id'>) => call<Product>('/products', { method: 'POST', input }),
    async ({ name }) => {
      onClose()
      say(`Đã thêm ${name}.`)
      await reload('products')
    },
  )
  const wrong = (save.error?.details.fields ?? {}) as Partial<Record<string, string>>
  const isInvalid = Object.keys(wrong).length > 0
  return (
    <Dialog title="Thêm sản phẩm" onClose={onClose}>
      <form
        ref={form}
        onSubmit={(event) => {
          event.preventDefault()
          const all = new FormData(event.currentTarget)
          save.mutate({
            name: String(all.get('name')).trim(),
            sku: String(all.get('sku')).trim().toUpperCase(),
            kind: all.get('kind') as Kind,
            price: Number(all.get('price')),
            stock: Number(all.get('stock')),
          })
        }}
      >
        <label>
          Tên
          <input name="name" required maxLength={120} placeholder="Ghế công thái học" />
        </label>
        <div className="pair">
          <label>
            Mã sản phẩm
            <input
              name="sku"
              required
              maxLength={12}
              placeholder="GH-01"
              aria-invalid={!!wrong.sku}
            />
          </label>
          <label>
            Loại
            <select name="kind">
              {Object.entries(KINDS).map(([kind, name]) => (
                <option key={kind} value={kind}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {wrong.sku && (
          <p role="alert" className="wrong">
            {wrong.sku}
          </p>
        )}
        <div className="pair">
          <label>
            Giá bán
            <input
              name="price"
              type="number"
              required
              min={1000}
              step={1000}
              placeholder="990000"
            />
          </label>
          <label>
            Tồn kho
            <input name="stock" type="number" required min={0} defaultValue={10} />
          </label>
        </div>
        {!isInvalid && <Problem what="thêm sản phẩm" error={save.error} />}
        <div className="actions">
          <button type="button" onClick={onClose}>
            Đóng
          </button>
          <button type="submit" className="main" disabled={save.isPending}>
            {save.isPending ? 'Đang lưu…' : 'Lưu'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function Remove({ product: { id, name }, onClose }: { product: Product; onClose: () => void }) {
  const remove = useSave(
    () => call(`/products/${id}`, { method: 'DELETE' }),
    async () => {
      onClose()
      say(`Đã xóa ${name}.`)
      await reload('products')
    },
  )
  return (
    <Dialog title={`Xóa ${name}?`} onClose={onClose}>
      {remove.error?.status === 409 ? (
        <div role="alert" className="notice">
          <p>
            <b>Còn {String(remove.error.details.orders ?? 'vài')} đơn chưa giao có sản phẩm này.</b>{' '}
            Giao hoặc hủy các đơn đó trước.
          </p>
        </div>
      ) : (
        <>
          <p>Sản phẩm biến mất khỏi danh sách. Đơn cũ không bị ảnh hưởng.</p>
          <Problem what="xóa sản phẩm" error={remove.error} />
        </>
      )}
      <div className="actions">
        <button type="button" onClick={onClose}>
          Giữ lại
        </button>
        <button
          type="button"
          className="main danger"
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
        >
          {remove.isPending ? 'Đang xóa…' : 'Xóa sản phẩm'}
        </button>
      </div>
    </Dialog>
  )
}
