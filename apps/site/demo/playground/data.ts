import type { Customer, Line, Order, Product, Status } from '../types.ts'

// The same data every time, apart from the dates: these end today, so the chart is never empty.

const pick = <T>(all: readonly T[], at: number) => all[at % all.length] as T

export const products: Product[] = [
  { id: 1, sku: 'BP-75', name: 'Bàn phím cơ 75%', kind: 'keyboard', price: 1_890_000, stock: 24 },
  { id: 2, sku: 'TN-02', name: 'Tai nghe có mic', kind: 'headphones', price: 750_000, stock: 32 },
  { id: 3, sku: 'MH-27', name: 'Màn hình 27 inch', kind: 'screen', price: 5_490_000, stock: 6 },
  { id: 4, sku: 'CH-01', name: 'Chuột không dây', kind: 'mouse', price: 690_000, stock: 41 },
  { id: 5, sku: 'GD-02', name: 'Giá đỡ màn hình đôi', kind: 'stand', price: 1_450_000, stock: 0 },
  { id: 6, sku: 'DT-01', name: 'Đèn treo màn hình', kind: 'lamp', price: 890_000, stock: 18 },
  { id: 7, sku: 'HB-07', name: 'Hub USB-C 7 cổng', kind: 'hub', price: 980_000, stock: 4 },
  { id: 8, sku: 'TL-90', name: 'Thảm len 90 cm', kind: 'mat', price: 450_000, stock: 53 },
  { id: 9, sku: 'CH-CT', name: 'Chuột công thái học', kind: 'mouse', price: 1_150_000, stock: 3 },
  { id: 10, sku: 'LO-01', name: 'Loa để bàn', kind: 'speaker', price: 1_680_000, stock: 11 },
  {
    id: 11,
    sku: 'MH-34',
    name: 'Màn hình cong 34 inch',
    kind: 'screen',
    price: 9_900_000,
    stock: 2,
  },
  { id: 12, sku: 'GD-01', name: 'Giá đỡ laptop nhôm', kind: 'stand', price: 520_000, stock: 27 },
]

const FAMILIES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ']
const MIDDLES = ['Minh', 'Lan', 'Quốc', 'Thu', 'Gia', 'Hồng', 'Đức']
const GIVENS = ['Anh', 'Hương', 'Bảo', 'Trang', 'Huy', 'Ngọc', 'Khoa', 'Vy', 'Long', 'Mai', 'Tú']
const TONES = ['%231f6fd1', '%230f766e', '%23b45309', '%23be185d', '%234b5563']

/** A small image as a data URL, so showing it sends no request. */
const avatarOf = (at: number) =>
  `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='${pick(TONES, at)}'/%3E%3Cg fill='%23fff' opacity='.85'%3E%3Ccircle cx='20' cy='16' r='7'/%3E%3Cpath d='M6 40a14 14 0 0 1 28 0z'/%3E%3C/g%3E%3C/svg%3E`

export const phoneOf = (at: number) => `0900 000 ${String(100 + at)}`

export const customers: Customer[] = Array.from({ length: 38 }, (_, at) => ({
  id: at + 1,
  name: `${pick(FAMILIES, at)} ${pick(MIDDLES, at)} ${pick(GIVENS, at)}`,
  email: `khach${at + 1}@test.example`,
  phone: phoneOf(at),
  avatar: at % 4 === 2 ? null : avatarOf(at),
  orders: 1 + ((at * 5) % 9),
  spent: (1 + ((at * 5) % 9)) * pick(products, at * 3).price,
}))

export const totalOf = (lines: readonly Line[], discount = 0) =>
  lines.reduce((sum, { price, quantity }) => sum + price * quantity, -discount)

export const lineOf = ({ id, name, price }: Product, quantity: number): Line => ({
  productId: id,
  name,
  price,
  quantity,
})

const HOUR = 3_600_000
const STEPS = {
  new: [],
  shipping: ['Đã xác nhận, giao cho đơn vị vận chuyển'],
  done: ['Đã xác nhận, giao cho đơn vị vận chuyển', 'Khách đã nhận hàng'],
  cancelled: ['Đã hủy đơn'],
} as const satisfies Record<Status, readonly string[]>

/** How far an order is, going by how many came after it. */
function statusAt(at: number): Status {
  if (at < 6) return 'new'
  if (at % 11 === 9) return 'cancelled'
  return at < 15 ? 'shipping' : 'done'
}

/** The newest first, spread over four weeks. */
export function makeOrders(count: number): Order[] {
  const start = Math.floor(Date.now() / 60_000) * 60_000
  const every = (27 * 24 * HOUR) / count
  return Array.from({ length: count }, (_, at) => {
    const status = statusAt(at)
    // Not evenly, or every day would sell the same.
    const created = start - (at + 0.3 + 0.3 * Math.sin(at * 2.4)) * every
    const buyer = pick(customers, at * 7)
    const lines = Array.from({ length: 1 + ((at * 3) % 4 === 0 ? 1 : 0) }, (_, line) =>
      lineOf(pick(products, at * 5 + line * 4), 1 + ((at + line) % 5 === 3 ? 1 : 0)),
    )
    const discount = at % 6 === 4 ? 100_000 : 0
    const stepAt = (step: number) =>
      new Date(Math.min(start, created + step * 9 * HOUR)).toISOString()
    return {
      id: 1000 + count - at,
      customer: buyer.name,
      phone: buyer.phone,
      lines,
      discount,
      total: totalOf(lines, discount),
      status,
      note: at === 1 ? 'Khách nhờ gọi trước khi giao.' : '',
      createdAt: stepAt(0),
      history: [
        { at: stepAt(0), what: 'Khách đặt đơn', by: 'Website' },
        ...STEPS[status].map((what, step) => ({ at: stepAt(step + 1), what, by: 'Hà My' })),
      ],
    }
  })
}

export const orders = makeOrders(84)

export const coupons = [
  { id: 'GOCMAY10', percent: 10 },
  { id: 'KHACHQUEN', percent: 5 },
]
