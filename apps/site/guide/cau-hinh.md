# Cấu hình

`startPlayground(config)` nhận các trường sau.

## `api`

**Bắt buộc.** Cho biết request nào được giả lập.

| Trường      | Ý nghĩa                                                                                                                                                                                       |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prefix`    | Mọi request dưới đường dẫn này được giả lập hoặc bị chặn, ví dụ `/api/`. Có `/` ở hai đầu                                                                                                     |
| `endpoints` | Danh sách API, mỗi API có tên ngắn, `method`, `path`, tùy chọn `label`, [`respond`](./kich-ban#api-khong-tra-thang-mot-danh-sach) và [`toRow`](./kich-ban#form-gui-len-khac-cau-truc-du-lieu) |
| `origin`    | Địa chỉ của API khi khác địa chỉ app, ví dụ `https://api.example.com`. Mặc định là địa chỉ app                                                                                                |

```ts
api: {
  prefix: '/api/',
  endpoints: {
    'users.list': { method: 'GET', path: '/api/users', label: 'Danh sách thành viên' },
    'users.delete': { method: 'DELETE', path: '/api/users/:id', label: 'Xóa thành viên' },
  },
},
```

Tên ngắn như `users.list` là tên dùng trong kịch bản. `label` là tên cho người đọc, hiện kèm tên ngắn trong panel và nội dung báo lỗi. Không có `label` thì panel chỉ hiện tên ngắn.

## `scenarios`

**Bắt buộc.** Danh sách [kịch bản](./kich-ban), ít nhất một. Kịch bản đầu tiên chạy khi mở tab mới.

## `refresh`

**Bắt buộc.** Hàm bỏ dữ liệu cũ và tải lại, trả về Promise. Được gọi mỗi khi một kịch bản bắt đầu.

## `people`

Thêm phần **Tạo người dùng giả** vào màn hình sửa: chọn ngôn ngữ của tên, số người, số người không có avatar, số tên dài.

```ts
people: {
  fixture: 'users',
  toRow: ({ id, name, email, avatar }) => ({ id, name, email, avatar, role: 'member' }),
},
```

`toRow` đổi một người giả sang cấu trúc dữ liệu của app bạn. Email luôn thuộc `test.example` nên không trùng ai.

## `build`

Tên bản build, hiện trong nội dung báo lỗi. Ví dụ mã commit.

## `workerUrl`

Chỉ cần khi app nằm dưới đường dẫn con, tức `base` trong Vite khác `/`:

```ts
workerUrl: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
```

## `bridgePort`

Cổng nối với Claude, mặc định `4319`. Đổi thì đặt cùng số cho biến `PLAYGROUND_PORT` của MCP server.

## Tắt Playground khi đang chạy

`startPlayground` trả về một object có `dispose()`. Hàm này gỡ panel và ngừng giả lập. Từ lúc đó request đi tới API thật, nên hãy gỡ app khỏi trang trước.
