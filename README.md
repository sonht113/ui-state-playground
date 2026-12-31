<div align="center">

<img src="apps/site/public/logo.svg" width="72" height="72" alt="">

# UI State Playground

**Thấy màn hình lỗi trước người dùng**

Gắn một panel nhỏ vào app React để đổi dữ liệu giả ngay trong trình duyệt:<br>
lỗi 500, mạng chậm, danh sách rỗng, không có quyền.

[![Bản beta của core trên npm](https://img.shields.io/npm/v/@ui-state-playground/core/beta?label=core&color=6d28d9)](https://www.npmjs.com/package/@ui-state-playground/core)
[![Bản beta của mcp trên npm](https://img.shields.io/npm/v/@ui-state-playground/mcp/beta?label=mcp&color=6d28d9)](https://www.npmjs.com/package/@ui-state-playground/mcp)
[![Kết quả CI](https://github.com/sonht113/ui-state-playground/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/sonht113/ui-state-playground/actions/workflows/ci.yml)
[![Giấy phép MIT](https://img.shields.io/badge/license-MIT-15803d)](LICENSE)

[Website](https://sonht113.github.io/ui-state-playground/) ·
[Chạy thử, không cần cài](https://sonht113.github.io/ui-state-playground/#demo) ·
[Hướng dẫn cài đặt](https://sonht113.github.io/ui-state-playground/guide/bat-dau) ·
[Xử lý sự cố](https://sonht113.github.io/ui-state-playground/guide/xu-ly-su-co)

<img src="apps/site/public/images/panel.png" width="820" alt="Panel mở cạnh trang Đơn hàng, có nút tình huống cho API của màn hình này và danh sách kịch bản có sẵn">

</div>

## Làm được gì

- **Đổi trạng thái bằng một lần bấm.** Chọn một kịch bản, app đổi theo ngay. Không sửa code, không cần backend.
- **Gợi ý theo màn hình đang mở.** Panel biết màn hình này gọi API nào và có sẵn nút cho từng API: rỗng, chậm, mất mạng, lỗi 500, 403.
- **Tự tạo tình huống.** Chọn mẫu có sẵn (rỗng, chậm 3 giây, mất mạng, lỗi 500, lỗi rồi thử lại được, 403) hoặc tự soạn từng API trả về gì.
- **Chạy từ file Swagger.** Nhập file OpenAPI của backend là mọi API có dữ liệu mẫu đúng kiểu, không phải khai báo từng cái.
- **Test theo test case.** Dán test case từ sheet, nhờ AI bất kỳ chuyển giúp, rồi bấm từng cái: app hiện đúng tình huống, ghi Đạt hoặc Không đạt tại chỗ.
- **Bật tắt bằng một nút.** Tắt thì tab đó dùng API thật, các tab khác không đổi.
- **Biết app đã gọi gì.** Nhật ký ghi từng lượt gọi API và mã trả về, kể cả khi app tự gọi lại.
- **Gửi lỗi cho dev bằng một file.** Dev nhập file là mở lại đúng tình huống QC gặp.
- **Nhờ Claude chọn giúp.** Bạn nói muốn xem gì, Claude đề xuất một kịch bản đã có, bạn xác nhận thì tab mới đổi. Không bắt buộc.

## Bắt đầu

Cần React 18 và Vite 7 trở lên. Đang là bản beta, cách khai báo có thể thay đổi giữa các phiên bản.

**1. Cài package**

```sh
npm install -D @ui-state-playground/core@beta
```

**2. Thêm plugin vào `vite.config.ts`**

```ts
import { playground } from '@ui-state-playground/core/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: [react(), playground()] })
```

**3. Khai báo API và một kịch bản trong `src/playground.config.ts`**

```ts
import type { PlaygroundConfig } from '@ui-state-playground/core'
import { loadTasks } from './tasks'

export const config: PlaygroundConfig = {
  api: {
    prefix: '/api/',
    endpoints: { 'tasks.list': { method: 'GET', path: '/api/tasks' } },
  },
  scenarios: [
    {
      version: 1,
      id: 'normal',
      name: 'Bình thường',
      fixtures: { tasks: [{ id: 1, title: 'Viết báo cáo lỗi' }] },
      rules: [
        {
          endpoint: 'tasks.list',
          responses: [{ status: 200, fixture: 'tasks' }],
          afterLast: 'repeatLast',
        },
      ],
    },
  ],
  // Hàm tải lại dữ liệu của app, trả về Promise. Được gọi mỗi khi đổi kịch bản.
  refresh: loadTasks,
}
```

**4. Khởi động trước khi hiện app, trong `src/main.tsx`**

```tsx
if (import.meta.env.VITE_PLAYGROUND === '1') {
  const { startPlayground } = await import('@ui-state-playground/core')
  const { config } = await import('./playground.config')
  await startPlayground(config)
}

// Import app sau cùng, vì có app gọi API ngay lúc được import.
const { App } = await import('./App')
root.render(<App />)
```

**5. Chạy**

```sh
VITE_PLAYGROUND=1 npx vite
```

Trên Windows PowerShell: `$env:VITE_PLAYGROUND = '1'; npx vite`.

Bấm nút **Dữ liệu giả** ở góc dưới màn hình, rồi **Tạo kịch bản** để thêm các trạng thái còn lại. Xem app mẫu hoàn chỉnh trong [`example/`](example).

Backend đã có Swagger thì đưa file OpenAPI vào [`api.openapi`](https://sonht113.github.io/ui-state-playground/guide/cau-hinh#file-api), không cần `endpoints` và `scenarios` như ở bước 3.

Đặt lên địa chỉ dev mà cả team dùng chung thì khai báo [`startOff`](https://sonht113.github.io/ui-state-playground/guide/cau-hinh#startoff) để mở lên vẫn là API thật. Địa chỉ đó phải là HTTPS.

## Dùng với Claude

Cần Node.js 24.11 trở lên. Khai báo một lần, thay địa chỉ bằng địa chỉ app của bạn:

```sh
claude mcp add playground --env PLAYGROUND_ORIGINS=http://localhost:5173 -- npx -y @ui-state-playground/mcp@beta
```

Sau đó mở panel, chọn mục **Claude** và làm theo các bước ghép tab. Dùng Claude Desktop thì xem [hướng dẫn](https://sonht113.github.io/ui-state-playground/guide/claude).

## App thật vẫn nguyên vẹn

- **Không gọi server.** Request dưới đường dẫn bạn khai báo, ví dụ `/api/`, được trả lời ngay trong trình duyệt. Thứ không có trong kịch bản bị chặn và báo 501.
- **Không lọt vào bản phát hành.** Playground chỉ có mặt khi build với `VITE_PLAYGROUND=1`.
- **Không sửa code gọi API.** App vẫn dùng `fetch`, axios hay React Query như cũ.
- **Mỗi tab một kịch bản.** Đổi ở tab này không ảnh hưởng tab kia.

Một số thứ chưa chặn được, ví dụ WebSocket. Xem [giới hạn](docs/running.md#giới-hạn).

## Phát triển

Cần Node.js 24.11 trở lên, pnpm và Chrome.

```sh
pnpm install
pnpm demo         # http://localhost:5173
```

| Lệnh                              | Việc                                                          |
| --------------------------------- | ------------------------------------------------------------- |
| `pnpm pilot`                      | App mẫu lớn hơn: tìm kiếm, phân trang, cache, tự gọi lại      |
| `pnpm site`                       | Website, sửa tới đâu thấy tới đó                              |
| `pnpm lint`, `pnpm format`        | Kiểm tra, hoặc tự sửa lỗi ESLint và định dạng Prettier        |
| `pnpm typecheck`, `pnpm test`     | Kiểm tra kiểu và chạy unit test                               |
| `pnpm build`                      | Build mọi package và app, cần chạy trước E2E và test website  |
| `pnpm test:e2e`, `pnpm test:site` | E2E trên Chrome và test website                               |
| `pnpm test:example`               | Đóng gói, cài vào một thư mục ngoài repo rồi kiểm tra tự động |

| Thư mục                   | Nội dung                                                                     |
| ------------------------- | ---------------------------------------------------------------------------- |
| `packages/playground`     | [`@ui-state-playground/core`](packages/playground), gắn vào app              |
| `packages/playground-mcp` | [`@ui-state-playground/mcp`](packages/playground-mcp), MCP server cho Claude |
| `packages/contracts`      | Kiểu dữ liệu dùng chung, gộp sẵn vào hai package trên                        |
| `apps`                    | Demo, app pilot và website                                                   |
| `example`                 | Project riêng, cài package từ npm như một app thật                           |

Tài liệu trong repo:

- [Chạy demo, ghép với Claude, đặt lên HTTPS](docs/running.md)
- [Nhật ký thay đổi](CHANGELOG.md)
- [Đóng gói và phát hành](docs/release.md)
- [Kế hoạch MVP](docs/mvp-plan.md) và [biên bản thử với QC](docs/mcp-poc.md)

## Giấy phép

[MIT](LICENSE)
