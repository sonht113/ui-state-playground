import type { Me } from '../types.ts'
import { coupons, customers, makeOrders, orders, products } from './data.ts'

type Answer = { status: number | 'networkError'; delayMs?: number; [name: string]: unknown }
type Answers = Record<string, Answer[]>

export const owner: Me = { name: 'Hà My', title: 'Chủ tiệm', canEdit: true }
const helper: Me = { name: 'Phạm Gia Huy', title: 'Chỉ được xem', canEdit: false }

const fixtures = { orders, products, customers, coupons }

/** What every API answers when nothing is wrong. */
const usual = {
  me: [{ status: 200, body: owner }],
  'auth.login': [{ status: 204 }],
  'overview.sales': [{ status: 200, fixture: 'orders' }],
  'orders.list': [{ status: 200, fixture: 'orders' }],
  'orders.detail': [{ status: 200, fixture: 'orders' }],
  // Answered by `handle` in config.ts.
  'orders.create': [{ status: 201 }],
  'orders.update': [{ status: 200, update: { fixture: 'orders' } }],
  'products.list': [{ status: 200, fixture: 'products' }],
  'products.create': [{ status: 201, add: { fixture: 'products' } }],
  'products.update': [{ status: 200, update: { fixture: 'products' } }],
  'products.delete': [{ status: 204, remove: { fixture: 'products' } }],
  'customers.list': [{ status: 200, fixture: 'customers' }],
  'coupons.detail': [{ status: 200, fixture: 'coupons' }],
} satisfies Answers

const failed = (status: number, code: string, more: object = {}) => ({
  status,
  body: { code, ...more },
})
/** Until the person presses the button again. */
const first = (answer: Answer, then: Answer[]) => [{ ...answer, untilAction: true }, ...then]
const FORBIDDEN = [failed(403, 'FORBIDDEN')]

type Changes = {
  hint?: string
  fixtures?: Partial<typeof fixtures>
  answers?: Partial<Record<keyof typeof usual, Answer[]>>
  /** For some requests alone, next to the usual answer for all others. */
  only?: { endpoint: keyof typeof usual; query: Record<string, string>; responses: Answer[] }
  delayMs?: number
}

/** Everything as usual, apart from the changes. */
const scenario = (
  id: string,
  name: string,
  { hint, answers, only, delayMs = 250, ...changes }: Changes = {},
) => ({
  version: 1,
  id,
  name,
  ...(hint && { hint }),
  fixtures: { ...fixtures, ...changes.fixtures },
  rules: [
    ...Object.entries({ ...usual, ...answers }).map(([endpoint, responses]) => ({
      endpoint,
      responses,
    })),
    ...(only ? [only] : []),
  ].map(({ endpoint, responses, ...limits }) => ({
    endpoint,
    ...limits,
    // Not zero, or nobody would see that the app says it is loading. Every screen waits until it is
    // known who is logged in, so that is never slow.
    responses: responses.map((answer) => ({
      delayMs: endpoint === 'me' ? 250 : delayMs,
      ...answer,
    })),
    afterLast: 'repeatLast',
  })),
})

const LONG_NAME =
  'Công ty Trách nhiệm hữu hạn Thương mại Dịch vụ Xuất nhập khẩu Thiết bị Văn phòng Minh Anh'

export const scenarios = [
  scenario('normal', 'Bình thường'),
  scenario('new-shop', 'Tiệm mới mở, chưa có gì', {
    fixtures: { orders: [], products: [], customers: [], coupons: [] },
  }),
  scenario('busy', 'Mùa cao điểm, 400 đơn', { fixtures: { orders: makeOrders(400) } }),
  scenario('long-names', 'Tên rất dài, số tiền rất lớn', {
    fixtures: {
      orders: orders.map((order, at) =>
        at ? order : { ...order, customer: LONG_NAME, total: 12_345_678_900 },
      ),
      products: products.map((product) =>
        product.stock > 0
          ? product
          : {
              ...product,
              name: `${product.name} có tay đòn lò xo, kẹp bàn dày tới 10 cm, màu đen`,
            },
      ),
      customers: customers.map((customer, at) =>
        at ? customer : { ...customer, name: LONG_NAME, spent: 12_345_678_900 },
      ),
    },
  }),
  scenario('slow', 'Mạng chậm', { delayMs: 3000 }),
  scenario('helper', 'Nhân viên chỉ được xem', {
    hint: 'Mở từng màn hình, tìm nút thêm, sửa, xóa.',
    answers: {
      me: [{ status: 200, body: helper }],
      'overview.sales': FORBIDDEN,
      'orders.create': FORBIDDEN,
      'orders.update': FORBIDDEN,
      'products.create': FORBIDDEN,
      'products.update': FORBIDDEN,
      'products.delete': FORBIDDEN,
    },
  }),
  scenario('expired', 'Hết phiên đăng nhập', {
    hint: 'Bấm Đăng nhập lại.',
    answers: { me: first(failed(401, 'SESSION_EXPIRED'), usual.me) },
  }),
  scenario('sales-down', 'Chỉ phần doanh thu bị lỗi', {
    hint: 'Mở Tổng quan.\nBấm Tải lại trong ô doanh thu.',
    answers: { 'overview.sales': first(failed(500, 'SERVER_ERROR'), usual['overview.sales']) },
  }),
  scenario('page-fails', 'Chỉ trang 2 của đơn hàng bị lỗi', {
    hint: 'Mở Đơn hàng, bấm Trang sau.\nBấm Tải lại.',
    only: {
      endpoint: 'orders.list',
      query: { page: '2' },
      responses: first(failed(500, 'SERVER_ERROR'), usual['orders.list']),
    },
  }),
  scenario('search-slow', 'Tìm đơn hàng thì chậm', {
    hint: 'Mở Đơn hàng, gõ vào ô tìm kiếm.',
    only: {
      endpoint: 'orders.list',
      query: { q: '*' },
      responses: usual['orders.list'].map((answer) => ({ ...answer, delayMs: 3000 })),
    },
  }),
  scenario('update-retry', 'Xác nhận đơn lỗi một lần rồi được', {
    hint: 'Mở một đơn đang chờ xác nhận.\nBấm Xác nhận đơn, rồi bấm Thử lại.',
    answers: { 'orders.update': first(failed(500, 'SERVER_ERROR'), usual['orders.update']) },
  }),
  scenario('conflict', 'Người khác vừa sửa đơn này', {
    hint: 'Mở một đơn đang chờ xác nhận.\nBấm Xác nhận đơn.',
    answers: {
      'orders.update': first(
        failed(409, 'CONFLICT', { by: 'Phạm Gia Huy' }),
        usual['orders.update'],
      ),
    },
  }),
  scenario('sold-out', 'Hết hàng đúng lúc gửi đơn', {
    hint: 'Mở Tạo đơn, chọn khách và Màn hình 27 inch, số lượng 2.\nBấm Tạo đơn.',
    answers: {
      'orders.create': first(
        failed(422, 'OUT_OF_STOCK', { productId: 3, left: 1 }),
        usual['orders.create'],
      ),
    },
  }),
  scenario('stock-fails', 'Sửa tồn kho bị lỗi', {
    hint: 'Mở Sản phẩm, bấm dấu cộng ở một dòng.\nNhìn số tồn kho quay về.',
    answers: { 'products.update': [failed(500, 'SERVER_ERROR')] },
  }),
  scenario('sku-taken', 'Mã sản phẩm đã có', {
    hint: 'Mở Sản phẩm, bấm Thêm sản phẩm.\nĐiền form rồi bấm Lưu.',
    answers: {
      'products.create': first(
        failed(422, 'INVALID', { fields: { sku: 'Mã này đã có ở sản phẩm khác.' } }),
        usual['products.create'],
      ),
    },
  }),
  scenario('in-use', 'Không xóa được sản phẩm đang có đơn', {
    hint: 'Mở Sản phẩm, bấm nút xóa ở một dòng.\nBấm Xóa sản phẩm.',
    answers: { 'products.delete': [failed(409, 'IN_USE', { orders: 3 })] },
  }),
  scenario('more-fails', 'Xem thêm khách bị lỗi giữa chừng', {
    hint: 'Mở Khách hàng, bấm Xem thêm.\nBấm Thử lại.',
    only: {
      endpoint: 'customers.list',
      query: { cursor: '12' },
      responses: first(failed(500, 'SERVER_ERROR'), usual['customers.list']),
    },
  }),
]
