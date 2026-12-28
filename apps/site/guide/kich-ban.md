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
React Query mặc định gọi lại vài lần khi lỗi, nên lượt 500 có thể trôi qua mà bạn không thấy lỗi trên màn hình. Mục **Nhật ký** vẫn ghi đủ. Muốn thấy lỗi thì đặt số lượt 500 nhiều hơn số lần app tự gọi lại.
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

## Quy tắc và giới hạn

Playground kiểm tra kịch bản khi khởi động và nói rõ chỗ sai.

| Trường            | Quy tắc                                                                     |
| ----------------- | --------------------------------------------------------------------------- |
| `id`              | Chữ thường không dấu, số và dấu `-`, tối đa 64 ký tự                        |
| `name`            | Tối đa 120 ký tự                                                            |
| `fixtures`        | Tên bắt đầu bằng chữ thường, tối đa 1000 dòng. Mỗi dòng có `id` không trùng |
| `rules`           | 1 đến 50 rule. Hai rule không được khớp cùng một request                    |
| `responses`       | 1 đến 10 lượt                                                               |
| `status`          | 200 đến 599. 204, 205 và 304 không có nội dung                              |
| `delayMs`         | 0 đến 10000                                                                 |
| `body`, `fixture` | Chỉ dùng một trong hai                                                      |
| `remove`          | Chỉ cho API `DELETE` trả 204. `id` phải trùng với giá trị trong `params`    |
