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

## `backlog`

Thêm nút **Tạo ticket Backlog** để QC gửi báo lỗi kèm file kịch bản JSON sang Nulab Backlog. Khai báo trong `startPlayground`:

```ts
backlog: {
  endpoint: '/__playground/backlog',
  projects: ['WEB'],
},
```

Endpoint nằm cùng domain với app và ngoài `api.prefix` để request tạo ticket đến backend. Danh sách chứa các project key mà QC được chọn trong panel.

Trong backend, gắn handler sau vào route `POST /__playground/backlog`. Handler nhận một Web `Request` và trả `Response`:

```ts
import { createBacklogHandler } from '@ui-state-playground/core/backlog'

const handleBacklog = createBacklogHandler({
  origin: 'https://team.backlog.com',
  apiKey: process.env.BACKLOG_API_KEY!,
  projects: {
    WEB: { projectId: 10, issueTypeId: 4, priorityId: 3 },
  },
  authorize: (request) => canFileBug(request),
})
```

Thay các ID bằng giá trị của project trên Backlog. `canFileBug` là hàm của app kiểm tra phiên đăng nhập và quyền tạo bug. Đặt `BACKLOG_API_KEY` trong môi trường backend. Chức năng này dùng tài khoản sở hữu API key để tạo ticket.

Demo trong repo dùng các project thử nghiệm và lưu ticket trên máy để kiểm tra luồng.

## `workerUrl`

Chỉ cần khi app nằm dưới đường dẫn con, tức `base` trong Vite khác `/`:

```ts
workerUrl: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
```

## `bridgePort`

Cổng nối với Claude, mặc định `4319`. Đổi thì đặt cùng số cho biến `PLAYGROUND_PORT` của MCP server.

## Tắt Playground khi đang chạy

`startPlayground` trả về một object có `dispose()`. Hàm này gỡ panel và ngừng giả lập. Từ lúc đó request đi tới API thật, nên hãy gỡ app khỏi trang trước.
