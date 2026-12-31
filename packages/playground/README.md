# @ui-state-playground/core

**Thấy màn hình lỗi trước người dùng.** Gắn một panel nhỏ vào app React để đổi dữ liệu giả ngay trong trình duyệt: lỗi 500, mạng chậm, danh sách rỗng, không có quyền.

[Chạy thử, không cần cài](https://sonht113.github.io/ui-state-playground/#demo) · [Hướng dẫn đầy đủ](https://sonht113.github.io/ui-state-playground/guide/bat-dau) · [Mã nguồn](https://github.com/sonht113/ui-state-playground)

![Panel mở cạnh trang Đơn hàng, có nút tình huống cho API của màn hình này và danh sách kịch bản](https://sonht113.github.io/ui-state-playground/images/panel.png)

- Đổi kịch bản bằng một lần bấm. Panel gợi ý sẵn tình huống cho các API của màn hình đang mở.
- Nhập file OpenAPI (Swagger) là mọi API có dữ liệu mẫu.
- Dán test case từ sheet, bấm từng cái để app hiện đúng tình huống.
- Xem từng lượt gọi API và mã trả về.
- Chuyển kịch bản cho người khác bằng một file.

Cần React 18 và Vite 7 trở lên. Đã thử trên Chrome và Firefox. Đang là bản beta, cách khai báo có thể thay đổi giữa các phiên bản.

## Cài đặt

```sh
npm install --save-dev @ui-state-playground/core@beta
```

**1. Thêm plugin vào `vite.config.ts`.** Plugin chỉ hoạt động khi có biến môi trường `VITE_PLAYGROUND=1`, không đọc từ file `.env`.

```ts
import { playground } from '@ui-state-playground/core/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: [react(), playground()] })
```

**2. Khai báo API và một kịch bản trong `src/playground.config.ts`.** Các trạng thái khác tạo được trong panel.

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

**3. Khởi động trước khi hiện app, trong `src/main.tsx`.**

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

Viết điều kiện `=== '1'` ngay tại đó để bản build thường bỏ hẳn Playground. Nếu `startPlayground` báo lỗi thì đừng hiện app, vì app sẽ gọi API thật. Đừng `import` app hay router ở đầu file, vì có router gọi API ngay lúc được import.

**4. Chạy.**

```sh
VITE_PLAYGROUND=1 npx vite
```

Trên Windows PowerShell: `$env:VITE_PLAYGROUND = '1'; npx vite`.

Bấm nút **Dữ liệu giả** ở góc dưới để đổi kịch bản, hoặc bấm một tình huống ở nhóm **Cho màn hình này**: rỗng, chậm, mất mạng, lỗi 500, 403.

App có đăng nhập thì khai báo thêm [`essential`](https://sonht113.github.io/ui-state-playground/guide/cau-hinh#api-thiet-yeu) để chọn lỗi cho mọi API mà app vẫn mở được.

**Backend đã có Swagger**: đưa file OpenAPI vào `api.openapi`, không cần `endpoints` và `scenarios` ở bước 2. QC cũng tự nhập được file này trong panel.

```ts
import openapi from './openapi.json'

export const config: PlaygroundConfig = {
  api: { prefix: '/api/', openapi },
  refresh: loadTasks,
}
```

Mọi request dưới `prefix` được trả lời bằng dữ liệu giả. Request không có trong kịch bản bị chặn và báo 501. Công tắc **Dữ liệu giả** ở đầu panel đưa tab đó về API thật.

**Bản build cả team dùng chung**: thêm `startOff` để mở lên vẫn là API thật, ai cần dữ liệu giả thì tự bật. Địa chỉ phải là HTTPS.

```ts
startOff: import.meta.env.PROD,
```

**App nằm dưới đường dẫn con** (Vite `base` khác `/`): thêm `workerUrl` vào config.

```ts
workerUrl: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
```

## Dùng với Claude

Cài thêm [`@ui-state-playground/mcp`](https://www.npmjs.com/package/@ui-state-playground/mcp). Claude đề xuất một kịch bản đã có, bạn xác nhận trong tab thì mới áp dụng.

## Xem thêm

- [Viết kịch bản](https://sonht113.github.io/ui-state-playground/guide/kich-ban)
- [Dùng panel](https://sonht113.github.io/ui-state-playground/guide/panel)
- [Nhập file API](https://sonht113.github.io/ui-state-playground/guide/file-api)
- [Test theo test case](https://sonht113.github.io/ui-state-playground/guide/test-case)
- [Cấu hình](https://sonht113.github.io/ui-state-playground/guide/cau-hinh)
- [Xử lý sự cố](https://sonht113.github.io/ui-state-playground/guide/xu-ly-su-co)

## Giấy phép

MIT. Giấy phép của các thư viện đi kèm nằm trong `dist/THIRD-PARTY-LICENSES.txt`.
