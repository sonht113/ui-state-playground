# @ui-state-playground/core

**Thấy màn hình lỗi trước người dùng.** Gắn một panel nhỏ vào app React để đổi dữ liệu giả ngay trong trình duyệt: lỗi 500, mạng chậm, danh sách rỗng, không có quyền.

[Chạy thử, không cần cài](https://sonht113.github.io/ui-state-playground/#demo) · [Hướng dẫn đầy đủ](https://sonht113.github.io/ui-state-playground/guide/bat-dau) · [Mã nguồn](https://github.com/sonht113/ui-state-playground)

![Panel mở cạnh trang Đơn hàng, liệt kê các kịch bản có sẵn](https://sonht113.github.io/ui-state-playground/images/panel.png)

- Đổi kịch bản bằng một lần bấm, hoặc tự tạo từ mẫu ngay trong panel.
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

Bấm nút **Dữ liệu giả** ở góc dưới để đổi kịch bản, hoặc **Tạo kịch bản** để thêm trạng thái rỗng, chậm, mất mạng, lỗi 500, 403.

Mọi request dưới `prefix` được trả lời bằng dữ liệu giả. Request không có trong kịch bản bị chặn và báo 501.

**App nằm dưới đường dẫn con** (Vite `base` khác `/`): thêm `workerUrl` vào config.

```ts
workerUrl: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
```

## Dùng với Claude

Cài thêm [`@ui-state-playground/mcp`](https://www.npmjs.com/package/@ui-state-playground/mcp). Claude đề xuất một kịch bản đã có, bạn xác nhận trong tab thì mới áp dụng.

## Xem thêm

- [Viết kịch bản](https://sonht113.github.io/ui-state-playground/guide/kich-ban)
- [Dùng panel](https://sonht113.github.io/ui-state-playground/guide/panel)
- [Cấu hình](https://sonht113.github.io/ui-state-playground/guide/cau-hinh)
- [Xử lý sự cố](https://sonht113.github.io/ui-state-playground/guide/xu-ly-su-co)

## Giấy phép

MIT. Giấy phép của các thư viện đi kèm nằm trong `dist/THIRD-PARTY-LICENSES.txt`.
