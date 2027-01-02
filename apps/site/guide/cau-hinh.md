# Cấu hình

`startPlayground(config)` nhận các trường sau.

## `api`

**Bắt buộc.** Cho biết request nào được giả lập.

| Trường      | Ý nghĩa                                                                                                                                                                                                                                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prefix`    | Mọi request dưới đường dẫn này được giả lập hoặc bị chặn, ví dụ `/api/`. Có `/` ở hai đầu                                                                                                                                                                                                                 |
| `endpoints` | Danh sách API, mỗi API có tên ngắn, `method`, `path`, tùy chọn `label`, [`essential`](#api-thiet-yeu), [`respond`](./kich-ban#api-khong-tra-thang-mot-danh-sach), [`toRow`](./kich-ban#form-gui-len-khac-cau-truc-du-lieu) và [`handle`](./kich-ban#handle). Không bắt buộc với API đã có trong `openapi` |
| `openapi`   | File OpenAPI 3 của backend, hoặc mảng nhiều file. Xem [bên dưới](#file-api)                                                                                                                                                                                                                               |
| `origin`    | Địa chỉ của API khi khác địa chỉ app, ví dụ `https://api.example.com`. Mặc định là địa chỉ app                                                                                                                                                                                                            |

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

### File API

Có tài liệu OpenAPI (Swagger) thì đưa vào `openapi`, mọi API trong đó có dữ liệu mẫu đúng kiểu mà không phải khai báo từng cái:

```ts
import openapi from './openapi.json'

api: {
  prefix: '/api/',
  openapi,
},
```

- API có trong cả `endpoints` và file thì phần khai báo trong `endpoints` và trong kịch bản được ưu tiên. File chỉ thêm phần còn thiếu.
- Kịch bản dùng được API của file như API tự khai báo. Tên ngắn lấy từ đường dẫn, ví dụ `users.list`, `users.detail`, `users.create`. Kịch bản không nhắc tới API nào thì API đó trả về dữ liệu mẫu.
- Đường dẫn trong file phải nằm dưới `prefix`, tính cả phần trong `servers` của file.
- File nằm trong bản build có Playground, không nằm trong bản build thường.

QC cũng tự nhập hoặc thay file này trong panel được, xem [Nhập file API](./file-api).

### API thiết yếu

Có API mà thiếu nó thì app không mở được, ví dụ đăng nhập hay thông tin người đang đăng nhập. Đánh dấu bằng `essential`:

```ts
me: { method: 'GET', path: '/api/me', label: 'Người đang đăng nhập', essential: true },
```

Khi đó mẫu cho **mọi API** như **Lỗi server 500** không đụng tới API này, và panel không gợi ý nó ở mọi màn hình. Muốn thử thì vẫn chọn riêng được trong **Tạo kịch bản**.

::: info Phiên bản
`essential` và `openapi` có từ bản sau `0.1.0-beta.7`.
:::

## `scenarios`

Danh sách [kịch bản](./kich-ban). Kịch bản đầu tiên chạy khi mở tab mới. Nên là kịch bản bình thường, vì các tình huống trong panel và test case đều bắt đầu từ nó.

Không khai báo thì panel có sẵn kịch bản **Bình thường**, mọi API trả về theo [file API](#file-api).

## `testCases`

Test case dạng Markdown, một chuỗi hoặc mảng nhiều chuỗi, hiện ở mục **Test case** cho mọi người mở app:

```ts
import testCases from './test-cases.md?raw'
```

Xem [định dạng](./test-case#dinh-dang). Test case người dùng thêm trong panel mà trùng mã thì thay cho bản này, trong trình duyệt của họ.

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

## `startOff`

Đặt `true` thì app mở lên dùng API thật, ai cần dữ liệu giả thì tự bấm nút bật trong tab của mình. Mặc định là `false`, tức bật sẵn. Dùng cho bản build mà cả team mở chung:

```ts
startOff: import.meta.env.PROD,
```

`import.meta.env.PROD` là `true` trong bản đã build và `false` khi chạy `vite` trên máy.

Khi đang tắt, Playground không đăng ký service worker, không đụng tới request và không nối với Claude. Trên trang chỉ có thêm nút bật.

::: info Phiên bản
`startOff` có từ bản sau `0.1.0-beta.7`.
:::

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

## Gỡ Playground bằng code

Người dùng tự tắt được bằng [công tắc trong panel](./panel#tat-bat-du-lieu-gia). Phần này dành cho app cần gỡ hẳn Playground.

`startPlayground` trả về một object có `dispose()`. Hàm này gỡ panel và ngừng giả lập. Từ lúc đó request đi tới API thật, nên hãy gỡ app khỏi trang trước.
