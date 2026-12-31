import type { PlaygroundConfig } from '@ui-state-playground/core'
import { loadOrders } from './orders.ts'

const orders = [
  { id: 1042, customer: 'Nguyễn Minh Anh', item: 'Bàn phím cơ', total: 1_890_000, paid: true },
  { id: 1043, customer: 'Trần Lan Hương', item: 'Tai nghe', total: 750_000, paid: false },
  { id: 1044, customer: 'Lê Quốc Bảo', item: 'Màn hình 27 inch', total: 5_490_000, paid: true },
]
const fixtures = { orders }
const list = { status: 200, fixture: 'orders', delayMs: 250 }
const cancelled = (id: number) => ({
  status: 204,
  delayMs: 250,
  remove: { fixture: 'orders', id },
})
const failed = (status: number, code: string) => ({ status, delayMs: 250, body: { code } })

const showList = (...responses: object[]) => ({
  endpoint: 'orders.list',
  responses: responses.length ? responses : [list],
  afterLast: 'repeatLast',
})
const cancelEach = (...before: object[]) =>
  orders.map(({ id }) => ({
    endpoint: 'orders.cancel',
    params: { id: String(id) },
    responses: [...before, cancelled(id)],
    afterLast: 'repeatLast',
  }))

const testCases = `
## TC-01: Chưa có đơn hàng nào
Trang: ${location.pathname}
Bước:
1. Mở trang Đơn hàng
Mong đợi:
- Hiện "Chưa có đơn hàng nào"
API:
- GET /orders: rỗng

## TC-02: Mất mạng khi tải đơn hàng
Trang: ${location.pathname}
Bước:
1. Mở trang Đơn hàng
Mong đợi:
- Nhắc kiểm tra kết nối mạng, có nút Tải lại
API:
- GET /orders: mất mạng

## TC-03: Tên khách hàng rất dài
Trang: ${location.pathname}
Bước:
1. Mở trang Đơn hàng
2. Nhìn đơn đầu tiên
Mong đợi:
- Tên không đè lên số tiền và nút Hủy đơn
API:
- GET /orders: 3 dòng
  [{ "customer": "Công ty Trách nhiệm hữu hạn Thương mại Dịch vụ Xuất nhập khẩu Minh Anh" }]

## TC-04: Hủy đơn khi không có quyền
Trang: ${location.pathname}
Bước:
1. Bấm Hủy đơn ở một dòng bất kỳ
Mong đợi:
- Báo không có quyền, đơn vẫn còn trong danh sách
API:
- DELETE /orders/:id: lỗi 403

## TC-05: Khách nhận email khi đơn bị hủy
Trang: ${location.pathname}
Bước:
1. Hủy một đơn
Mong đợi:
- Khách nhận được email
API thật: phải gửi email thật
`

export const config: PlaygroundConfig = {
  api: {
    prefix: '/api/',
    endpoints: {
      'orders.list': { method: 'GET', path: '/api/orders', label: 'Danh sách đơn hàng' },
      'orders.cancel': { method: 'DELETE', path: '/api/orders/:id', label: 'Hủy đơn' },
    },
  },
  scenarios: [
    {
      version: 1,
      id: 'normal',
      name: 'Bình thường',
      fixtures,
      rules: [showList(), ...cancelEach()],
    },
    {
      version: 1,
      id: 'empty',
      name: 'Chưa có đơn nào',
      fixtures: { orders: [] },
      rules: [showList()],
    },
    {
      version: 1,
      id: 'slow',
      name: 'Mạng chậm',
      hint: 'Bấm Chạy lại, xem danh sách lúc đang tải.',
      fixtures,
      rules: [showList({ ...list, delayMs: 3000 }), ...cancelEach()],
    },
    {
      version: 1,
      id: 'cancel-retry',
      name: 'Hủy đơn lỗi một lần rồi được',
      hint: 'Bấm Hủy đơn ở một dòng, rồi bấm Thử lại.',
      fixtures,
      rules: [showList(), ...cancelEach(failed(500, 'SERVER_ERROR'))],
    },
    {
      version: 1,
      id: 'cancel-forbidden',
      name: 'Không có quyền hủy đơn',
      hint: 'Bấm Hủy đơn ở một dòng bất kỳ.',
      fixtures,
      rules: [
        showList(),
        {
          endpoint: 'orders.cancel',
          responses: [failed(403, 'FORBIDDEN')],
          afterLast: 'repeatLast',
        },
      ],
    },
  ],
  testCases,
  refresh: loadOrders,
  build: 'demo',
  workerUrl: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
}
