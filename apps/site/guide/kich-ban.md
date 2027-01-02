# Viết kịch bản

Một kịch bản gồm hai phần: **fixtures** là dữ liệu giả, **rules** là mỗi API trả về gì.

```ts
{
  version: 1,
  id: 'delete-retry',
  name: 'Xóa lỗi một lần rồi được',
  fixtures: {
    users: [
      { id: 7, name: 'Minh Anh' },
      { id: 42, name: 'Lan Hương' },
    ],
  },
  rules: [
    {
      endpoint: 'users.list',
      responses: [{ status: 200, fixture: 'users' }],
      afterLast: 'repeatLast',
    },
    {
      endpoint: 'users.delete',
      params: { id: '42' },
      responses: [
        { status: 500, body: { code: 'SERVER_ERROR' } },
        { status: 204, remove: { fixture: 'users', id: 42 } },
      ],
      afterLast: 'block',
    },
  ],
}
```

Kịch bản này: danh sách có hai người. Xóa Lan Hương lần đầu nhận 500, lần hai nhận 204. Sau đó tải lại danh sách chỉ còn Minh Anh.

## Trả lời theo lượt

`responses` là danh sách theo thứ tự. Request đầu tiên nhận phần tử đầu, request sau nhận phần tử kế tiếp. Hết danh sách thì theo `afterLast`:

| `afterLast`  | Ý nghĩa                                                   |
| ------------ | --------------------------------------------------------- |
| `repeatLast` | Lặp lại phản hồi cuối. Dùng cho hầu hết trường hợp        |
| `block`      | Chặn và báo 501. Dùng khi app không được gọi thêm lần nữa |

::: warning App tự gọi lại
React Query mặc định gọi lại vài lần khi lỗi, nên lượt 500 có thể trôi qua mà bạn không thấy lỗi trên màn hình. Thêm `untilAction` để giữ lượt đó tới khi người dùng bấm hoặc gõ gì đó trong app:

```ts
responses: [
  { status: 500, untilAction: true },
  { status: 200, fixture: 'users' },
],
```

App tự gọi lại bao nhiêu lần cũng nhận 500, bấm **Thử lại** thì được. Bấm trong panel không tính. Các mẫu trong panel và test case làm sẵn việc này. Không có `untilAction` thì mỗi request dùng một lượt, hợp để kiểm tra chính việc app tự gọi lại.
:::

## Các tình huống hay gặp

### Danh sách rỗng

```ts
fixtures: { users: [] },
```

### Mạng chậm

```ts
responses: [{ status: 200, fixture: 'users', delayMs: 3000 }],
```

### Mất mạng

```ts
responses: [{ status: 'networkError' }],
```

Request hỏng như khi rớt kết nối: `fetch` báo lỗi, app không nhận được mã nào. Thêm `delayMs: 10000` để giống lúc chờ lâu rồi mới đứt.

`navigator.onLine` vẫn là `true`, nên app nào dựa vào đó để hiện thông báo mất mạng thì tắt mạng trong DevTools của trình duyệt.

### Không có quyền

```ts
responses: [{ status: 403, body: { code: 'FORBIDDEN' } }],
```

### Chỉ một dòng bị lỗi

Đặt `params`. Rule chỉ khớp request có đúng giá trị đó. Bỏ `params` thì khớp mọi giá trị.

```ts
{ endpoint: 'users.delete', params: { id: '42' }, responses: [/* … */], afterLast: 'block' }
```

Giá trị trong `params` luôn là chuỗi, vì nó nằm trên đường dẫn.

### Chỉ một trang, một bộ lọc bị lỗi {#query}

Đặt `query`, là phần sau dấu `?` mà app gửi lên. Ví dụ danh sách vẫn xem được, chỉ sang trang 2 mới lỗi:

```ts
rules: [
  {
    endpoint: 'users.list',
    responses: [{ status: 200, fixture: 'users' }],
    afterLast: 'repeatLast',
  },
  {
    endpoint: 'users.list',
    query: { page: '2' },
    responses: [
      { status: 500, untilAction: true },
      { status: 200, fixture: 'users' },
    ],
    afterLast: 'repeatLast',
  },
]
```

- `'*'` là giá trị nào cũng được, miễn là có. Ví dụ `query: { q: '*' }` với `delayMs: 3000` thì chỉ lúc tìm kiếm mới chậm.
- App gửi thêm gì khác cũng không sao. `{ page: '2' }` khớp cả `?page=2&size=20`.
- Giá trị luôn là chuỗi, và phải đúng từng chữ với giá trị app gửi.
- `query` chỉ chọn request. Dữ liệu trang 2 có gì vẫn do [`respond`](#api-khong-tra-thang-mot-danh-sach) quyết định.

### Nhiều rule cho một API {#nhieu-rule}

Một API có thể có nhiều rule, khác nhau ở `params` và `query`. Request dùng rule có **nhiều điều kiện khớp nhất**, nên rule riêng cho trang 2 hay cho dòng 42 thắng rule chung, đặt trước hay sau đều được. Bằng nhau thì giá trị cụ thể thắng `'*'`, rồi tới rule viết trước.

Mỗi rule đếm lượt riêng.

::: info Phiên bản
`query`, và rule riêng đứng cạnh rule chung, có từ bản sau `0.1.0-beta.7`. Bản cũ hơn báo lỗi khi nhập file như vậy.
:::

## Thêm, sửa và xóa dữ liệu

Một phản hồi thành công có thể làm danh sách đổi theo, giống server thật:

```ts
rules: [
  { endpoint: 'users.create', responses: [{ status: 201, add: { fixture: 'users' } }], afterLast: 'repeatLast' },
  { endpoint: 'users.update', responses: [{ status: 200, update: { fixture: 'users' } }], afterLast: 'repeatLast' },
  { endpoint: 'users.delete', responses: [{ status: 204, remove: { fixture: 'users' } }], afterLast: 'repeatLast' },
],
```

| Trường   | Dùng cho       | Việc xảy ra                                                             |
| -------- | -------------- | ----------------------------------------------------------------------- |
| `add`    | `POST`         | Thêm một dòng từ dữ liệu app gửi lên. Không có `id` thì tự đặt `id` mới |
| `update` | `PUT`, `PATCH` | Sửa các trường app gửi lên, trường khác giữ nguyên                      |
| `remove` | `DELETE`       | Xóa dòng đó                                                             |

Dòng cần sửa hoặc xóa là dòng có `id` trùng với tham số cuối trên đường dẫn, ví dụ `42` trong `/api/users/42`. Không có dòng đó thì app nhận 404.

`add` và `update` trả về dòng vừa lưu. Muốn trả về thứ khác thì ghi `body` hoặc `fixture`, hoặc dùng status 204 để không trả về gì.

API xóa của bạn trả về nội dung thì ghi `body`:

```ts
responses: [{ status: 200, body: { success: true }, remove: { fixture: 'users' } }],
```

::: info Phiên bản
`remove` với status khác 204 có từ bản sau `0.1.0-beta.7`. Bản cũ hơn báo lỗi khi nhập file như vậy.
:::

`update` cũng dùng được với `POST` khi đường dẫn có tên dòng, ví dụ `POST /api/orders/:id/cancel`. Thêm [`toRow`](#form-gui-len-khac-cau-truc-du-lieu) để nói trường nào đổi.

Muốn thử lưu lỗi rồi thử lại, đặt lượt lỗi trước:

```ts
responses: [
  { status: 422, body: { code: 'EMAIL_TAKEN' } },
  { status: 201, add: { fixture: 'users' } },
],
```

Dữ liệu gõ vào form chỉ nằm trong tab đang mở. Nó không có trong file chia sẻ, và mất khi bấm **Chạy lại** hoặc tải lại trang.

### Form gửi lên khác cấu trúc dữ liệu

Form thường gửi ít trường hơn một dòng dữ liệu, hoặc bọc trong object khác. Thêm `toRow` vào khai báo API để đổi:

```ts
'users.create': {
  method: 'POST',
  path: '/api/users',
  toRow: (input) => ({
    active: true,
    joinedAt: new Date().toISOString(),
    ...(input as { name: string; email: string }),
  }),
},
```

API trả về dòng đã lưu trong object khác thì dùng `respond`, ví dụ `respond: ([row]) => ({ data: row })`.

## API không trả thẳng một danh sách

`fixture` gửi nguyên các dòng dữ liệu. Nếu API thật bọc trong object, hoặc có tìm kiếm và phân trang, thêm `respond` vào khai báo API:

```ts
endpoints: {
  'users.list': {
    method: 'GET',
    path: '/api/users',
    respond: (rows, { url }) => {
      const q = url.searchParams.get('q') ?? ''
      const items = rows.filter(({ name }) => String(name).includes(q))
      return { items, total: items.length }
    },
  },
  'users.detail': {
    method: 'GET',
    path: '/api/users/:id',
    // Trả về undefined thì app nhận 404.
    respond: (rows, { params }) => rows.find(({ id }) => String(id) === params.id),
  },
}
```

Nhiều API có thể đọc chung một fixture. Xóa một người ở danh sách thì trang chi tiết cũng không còn người đó.

## API làm nhiều việc hơn {#handle}

`respond` và `toRow` đủ cho hầu hết API. Có API thì không: một lần bấm đổi nhiều dòng, tạo đơn thì trừ tồn kho, tìm kiếm trong nhiều danh sách, tải file. Viết `handle` cho những API đó, giống một hàm trên server:

```ts
endpoints: {
  'orders.bulkShip': {
    method: 'POST',
    path: '/api/orders/bulk-ship',
    handle(data, { input }) {
      const { ids } = input as { ids: number[] }
      for (const id of ids) data.update('orders', id, { status: 'shipped' })
      return { shipped: ids.length }
    },
  },
  'search.all': {
    method: 'GET',
    path: '/api/search',
    handle(data, { url }) {
      const q = url.searchParams.get('q') ?? ''
      const found = (list: string) =>
        data.rows<{ id: number; name: string }>(list).filter(({ name }) => name.includes(q))
      return [...found('products'), ...found('customers')]
    },
  },
}
```

Trong kịch bản chỉ cần ghi status. `handle` chạy khi lượt đó thành công và không tự ghi `body`, `fixture`, `add`, `update` hay `remove`. Lượt lỗi thì trả lỗi, không chạy gì:

```ts
{
  endpoint: 'orders.bulkShip',
  responses: [{ status: 500, untilAction: true }, { status: 200 }],
  afterLast: 'repeatLast',
}
```

`data` là dữ liệu của kịch bản đang chạy. Đổi ở đây thì mọi màn hình thấy, bấm **Chạy lại** thì về như đầu.

| Hàm                              | Việc xảy ra                                                              |
| -------------------------------- | ------------------------------------------------------------------------ |
| `data.rows('orders')`            | Mọi dòng, là bản sao                                                     |
| `data.find('orders', id)`        | Một dòng, không có thì `undefined`. `id` nhận cả chuỗi từ đường dẫn      |
| `data.add('orders', {…})`        | Thêm dòng và trả về dòng đó. Không có `id` thì tự đặt `id` mới           |
| `data.update('orders', id, {…})` | Sửa các trường này, trả về dòng đã sửa. Không có dòng đó thì `undefined` |
| `data.remove('orders', id)`      | Xóa dòng, trả về `false` khi không có dòng đó                            |

Tham số thứ hai có `url`, `params` và `input`. `input` là nội dung app gửi lên: JSON, hoặc các ô của form, kể cả file.

Trả về gì thì app nhận JSON đó. Cần thứ khác thì trả về một `Response`:

```ts
// Không tìm thấy
return Response.json({ code: 'NOT_FOUND' }, { status: 404 })
// File để tải về
return new Response(csv, { headers: { 'content-type': 'text/csv' } })
```

Không trả về gì thì `GET` nhận 404, các method khác nhận phản hồi không có nội dung.

::: info Phiên bản
`handle`, và `update` với `POST`, có từ bản sau `0.1.0-beta.7`.
:::

## Kiểu TypeScript {#kieu}

Khai báo kiểu để editor nhắc tên trường và báo chỗ sai khi đang gõ:

```ts
import type { Scenario } from '@ui-state-playground/core'

export const scenarios: Scenario[] = [
  // …
]
```

## Chỉ cho tester phải làm gì

Chọn **Không có quyền xóa** xong thì màn hình chưa đổi gì, phải bấm xóa mới thấy lỗi. Ghi việc cần làm vào `hint`, panel hiện nó ngay dưới tên kịch bản, ở dòng **Làm gì để thấy**:

```ts
{
  version: 1,
  id: 'delete-retry',
  name: 'Xóa lỗi một lần rồi được',
  hint: 'Bấm Xóa ở dòng Lan Hương.\nBấm Thử lại.',
  // fixtures, rules như trên
}
```

- Mỗi dòng là một bước. Khi tester bấm **Chia sẻ**, các bước này được điền sẵn vào nội dung báo lỗi.
- Chỉ ghi thao tác. Kết quả mong đợi thì để tester tự ghi, vì app có thể đang sai.
- Không ghi `hint` thì panel tự gợi ý theo API bị lỗi hoặc chậm, ví dụ _Dùng chức năng “Xóa thành viên”_. Đặt [`label`](./cau-hinh) cho API để câu này dễ hiểu.

::: info Phiên bản
`hint` có từ bản sau `0.1.0-beta.6`. Bản cũ hơn báo lỗi khi gặp trường này.
:::

## Quy tắc và giới hạn

Playground kiểm tra kịch bản khi khởi động và nói rõ chỗ sai.

| Trường            | Quy tắc                                                                         |
| ----------------- | ------------------------------------------------------------------------------- |
| `id`              | Chữ thường không dấu, số và dấu `-`, tối đa 64 ký tự                            |
| `name`            | Tối đa 120 ký tự                                                                |
| `hint`            | Không bắt buộc, tối đa 300 ký tự                                                |
| `fixtures`        | Tên bắt đầu bằng chữ thường, tối đa 1000 dòng. Mỗi dòng có `id` không trùng     |
| `rules`           | 1 đến 200 rule. Hai rule của một API phải khác nhau ở `params` hoặc `query`     |
| `responses`       | 1 đến 10 lượt                                                                   |
| `status`          | 200 đến 599, hoặc `'networkError'`. 204, 205, 304 và mất mạng không có nội dung |
| `delayMs`         | 0 đến 10000                                                                     |
| `untilAction`     | `true` để giữ lượt này tới khi người dùng bấm hoặc gõ trong app                 |
| `body`, `fixture` | Chỉ dùng một trong hai                                                          |
| `add`             | Chỉ cho API `POST` trả 2xx                                                      |
| `update`          | Chỉ cho API `PUT`, `PATCH`, `POST` trả 2xx, đường dẫn có tham số                |
| `remove`          | Chỉ cho API `DELETE` trả 2xx. Có `id` thì phải trùng giá trị trong `params`     |
