import type { ApiEndpoint, MockData, PlaygroundConfig } from '@ui-state-playground/core'
import { refresh } from '../api.ts'
import {
  LOW_STOCK,
  type Coupon,
  type Customer,
  type CustomerPage,
  type Order,
  type OrderChange,
  type OrderInput,
  type OrderPage,
  type Product,
  type Sales,
} from '../types.ts'
import { lineOf, phoneOf, totalOf } from './data.ts'
import { owner, scenarios } from './scenarios.ts'
import testCases from './test-cases.md?raw'

type Rows = Parameters<NonNullable<ApiEndpoint['respond']>>[0]
// Fixtures in data.ts hold complete rows.
const as = <T>(rows: Rows) => rows as unknown as T[]

const plain = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()
const holds = (params: URLSearchParams, ...texts: unknown[]) =>
  plain(texts.join(' ')).includes(plain(params.get('q')?.trim() ?? ''))

const PAGE_SIZE = 8

function pageOfOrders(all: Order[], params: URLSearchParams): OrderPage {
  const found = all
    .filter(({ id, customer, phone }) => holds(params, id, customer, phone))
    .toSorted((a, b) => b.id - a.id)
  const count = (status: Order['status']) => found.filter((order) => order.status === status).length
  const status = params.get('status')
  const items = status ? found.filter((order) => order.status === status) : found
  const size = Number(params.get('size')) || PAGE_SIZE
  const from = (Number(params.get('page') ?? 1) - 1) * size
  return {
    items: items.slice(from, from + size),
    total: items.length,
    size,
    counts: {
      all: found.length,
      new: count('new'),
      shipping: count('shipping'),
      done: count('done'),
      cancelled: count('cancelled'),
    },
  }
}

const DAYS = 14

function salesOf(all: Order[]): Sales {
  const dayAt = (ago: number) => {
    const day = new Date()
    day.setDate(day.getDate() - ago)
    return day.toDateString()
  }
  const sold = all.filter(({ status }) => status !== 'cancelled')
  const on = (ago: number) => {
    const day = dayAt(ago)
    const found = sold.filter(({ createdAt }) => new Date(createdAt).toDateString() === day)
    return {
      date: day,
      total: found.reduce((sum, { total }) => sum + total, 0),
      orders: found.length,
    }
  }
  const back = Array.from({ length: DAYS * 2 }, (_, ago) => on(ago))
  const sum = (days: typeof back, name: 'total' | 'orders') =>
    days.reduce((total, day) => total + day[name], 0)
  const [now, earlier] = [back.slice(0, DAYS), back.slice(DAYS)]
  const isRecent = ({ createdAt }: Order) =>
    now.some(({ date }) => date === new Date(createdAt).toDateString())
  return {
    days: now.toReversed(),
    total: sum(now, 'total'),
    before: sum(earlier, 'total'),
    orders: sum(now, 'orders'),
    cancelled: all.filter((order) => order.status === 'cancelled' && isRecent(order)).length,
  }
}

function pageOfCustomers(all: Customer[], params: URLSearchParams): CustomerPage {
  const from = Number(params.get('cursor') ?? 0)
  const to = from + (Number(params.get('size')) || 12)
  return {
    items: all.slice(from, to),
    total: all.length,
    nextCursor: to < all.length ? to : null,
  }
}

/** Adds the order and takes its products out of the stock, as a server would. */
function createOrder(data: MockData, input: OrderInput): Order {
  const lines = input.lines.flatMap(({ productId, quantity }) => {
    const product = data.find<Product>('products', productId)
    if (!product) return []
    data.update('products', productId, { stock: Math.max(product.stock - quantity, 0) })
    return [lineOf(product, quantity)]
  })
  const buyer = data.find<Customer>('customers', input.customerId)
  const percent = data.find<Coupon>('coupons', input.coupon ?? '')?.percent ?? 0
  const discount = (totalOf(lines) * percent) / 100
  const now = new Date().toISOString()
  return data.add('orders', {
    customer: buyer?.name ?? 'Khách mới',
    phone: buyer?.phone ?? '',
    lines,
    discount,
    total: totalOf(lines, discount),
    status: 'new',
    note: '',
    createdAt: now,
    history: [{ at: now, what: 'Tạo đơn tại quầy', by: owner.name }],
  })
}

const SAYS: Partial<Record<Order['status'], string>> = {
  shipping: 'Đã xác nhận, giao cho đơn vị vận chuyển',
  done: 'Khách đã nhận hàng',
}
function changeOrder({ status, reason, note }: OrderChange, { history }: Order): Partial<Order> {
  if (status === undefined) return { note }
  const what = SAYS[status] ?? `Đã hủy đơn: ${reason ?? 'không rõ lý do'}`
  return { status, history: [...history, { at: new Date().toISOString(), what, by: owner.name }] }
}

export const config: PlaygroundConfig = {
  api: {
    prefix: '/api/',
    endpoints: {
      me: { method: 'GET', path: '/api/me', label: 'Người đang đăng nhập', essential: true },
      'auth.login': {
        method: 'POST',
        path: '/api/auth/login',
        label: 'Đăng nhập',
        essential: true,
      },
      'overview.sales': {
        method: 'GET',
        path: '/api/overview/sales',
        label: 'Doanh thu',
        respond: (rows) => salesOf(as<Order>(rows)),
      },
      'orders.list': {
        method: 'GET',
        path: '/api/orders',
        label: 'Danh sách đơn hàng',
        respond: (rows, { url }) => pageOfOrders(as<Order>(rows), url.searchParams),
      },
      'orders.detail': {
        method: 'GET',
        path: '/api/orders/:id',
        label: 'Chi tiết đơn hàng',
        respond: (rows, { params }) => as<Order>(rows).find(({ id }) => String(id) === params.id),
      },
      'orders.create': {
        method: 'POST',
        path: '/api/orders',
        label: 'Tạo đơn hàng',
        handle: (data, { input }) => createOrder(data, input as OrderInput),
      },
      'orders.update': {
        method: 'PATCH',
        path: '/api/orders/:id',
        label: 'Cập nhật đơn hàng',
        toRow: (input, { row }) => changeOrder(input as OrderChange, row as unknown as Order),
      },
      'products.list': {
        method: 'GET',
        path: '/api/products',
        label: 'Danh sách sản phẩm',
        respond: (rows, { url: { searchParams } }) =>
          as<Product>(rows).filter(
            ({ name, sku, stock }) =>
              holds(searchParams, name, sku) &&
              (searchParams.get('stock') !== 'low' || stock <= LOW_STOCK),
          ),
      },
      'products.create': { method: 'POST', path: '/api/products', label: 'Thêm sản phẩm' },
      'products.update': { method: 'PATCH', path: '/api/products/:id', label: 'Sửa tồn kho' },
      'products.delete': { method: 'DELETE', path: '/api/products/:id', label: 'Xóa sản phẩm' },
      'customers.list': {
        method: 'GET',
        path: '/api/customers',
        label: 'Danh sách khách hàng',
        respond: (rows, { url }) => pageOfCustomers(as<Customer>(rows), url.searchParams),
      },
      'coupons.detail': {
        method: 'GET',
        path: '/api/coupons/:code',
        label: 'Kiểm tra mã giảm giá',
        respond: (rows, { params }) => as<Coupon>(rows).find(({ id }) => id === params.code),
      },
    },
  },
  scenarios,
  testCases,
  refresh,
  people: {
    fixture: 'customers',
    toRow: ({ id, name, email, avatar }) => ({
      id,
      name,
      email,
      avatar,
      phone: phoneOf(id),
      orders: 1,
      spent: 750_000,
    }),
  },
  build: 'demo',
  workerUrl: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
}
