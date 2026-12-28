# @ui-state-playground/core

Giả lập API theo kịch bản ngay trong một tab trình duyệt, để thấy mọi trạng thái của giao diện: danh sách rỗng, tải chậm, không có quyền, lỗi rồi thử lại được. Có panel để chọn, sửa, chạy lại kịch bản, xem từng lượt gọi API và chuyển kịch bản cho người khác bằng file.

Bản beta, có thể thay đổi giữa các phiên bản. Cần React 19 và Vite 8 trở lên. Đã thử trên Chrome.

## Cài đặt

```sh
npm install --save-dev @ui-state-playground/core@beta
```

**1. Thêm plugin vào `vite.config.ts`.** Plugin chỉ hoạt động khi có biến môi trường `VITE_PLAYGROUND=1`.

```ts
import { playground } from '@ui-state-playground/core/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: [react(), playground()] })
```

**2. Khai báo API và kịch bản trong `src/playground.config.ts`.**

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
      id: 'retry',
      name: 'Lỗi 500 một lần rồi thành công',
      fixtures: { tasks: [{ id: 1, title: 'Viết báo cáo lỗi' }] },
      rules: [
        {
          endpoint: 'tasks.list',
          responses: [
            { status: 500, body: { code: 'SERVER_ERROR' } },
            { status: 200, fixture: 'tasks' },
          ],
          afterLast: 'repeatLast',
        },
      ],
    },
  ],
  // Bỏ dữ liệu cũ và tải lại. Được gọi mỗi khi một kịch bản bắt đầu.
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
root.render(<App />)
```

Viết điều kiện `=== '1'` ngay tại đó để bản build thường bỏ hẳn Playground. Nếu `startPlayground` báo lỗi thì đừng hiện app, vì app sẽ gọi API thật.

**4. Chạy.**

```sh
VITE_PLAYGROUND=1 npx vite
```

Mọi request dưới `prefix` được trả lời bằng dữ liệu giả. Request không có trong kịch bản bị chặn và báo 501. Bấm nút **Dữ liệu giả** ở góc dưới để đổi kịch bản.

**App nằm dưới đường dẫn con** (Vite `base` khác `/`): thêm `workerUrl` vào config.

```ts
workerUrl: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
```

## Dùng với Claude

Cài thêm [`@ui-state-playground/mcp`](https://www.npmjs.com/package/@ui-state-playground/mcp). Claude chỉ đề xuất, người dùng duyệt trong tab thì mới áp dụng.

Hướng dẫn đầy đủ và demo chạy thử: https://sonht113.github.io/ui-state-playground/

## Giấy phép

MIT. Giấy phép của các thư viện đi kèm nằm trong `dist/THIRD-PARTY-LICENSES.txt`.
