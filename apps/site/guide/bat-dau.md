# Cài đặt trong 5 phút

Bạn cần một app dùng React 18 trở lên, chạy bằng Vite 7 trở lên.

## 1. Cài package

::: code-group

```sh [npm]
npm install -D @ui-state-playground/core@beta
```

```sh [pnpm]
pnpm add -D @ui-state-playground/core@beta
```

```sh [yarn]
yarn add -D @ui-state-playground/core@beta
```

:::

::: tip Kiểm tra phiên bản đã cài
pnpm 11 trở lên bỏ qua bản phát hành chưa đủ 24 giờ và cài bản cũ hơn mà không báo. Xem số phiên bản trong `package.json`, bản mới nhất nằm ở [Nhật ký thay đổi](./nhat-ky-thay-doi).
:::

## 2. Thêm plugin vào Vite

```ts{1,6} [vite.config.ts]
import { playground } from '@ui-state-playground/core/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), playground()],
})
```

Plugin chỉ hoạt động khi có biến môi trường `VITE_PLAYGROUND=1`. Đặt nó lúc chạy lệnh như ở [bước 5](#5-chay), đừng ghi vào file `.env`.

## 3. Khai báo API và kịch bản

Tạo `src/playground.config.ts`. Ví dụ này có một API và hai kịch bản:

```ts [src/playground.config.ts]
import type { PlaygroundConfig } from '@ui-state-playground/core'
import { loadTasks } from './tasks'

const fixtures = {
  tasks: [
    { id: 1, title: 'Kiểm tra màn hình đăng nhập' },
    { id: 2, title: 'Viết báo cáo lỗi' },
  ],
}

export const config: PlaygroundConfig = {
  api: {
    prefix: '/api/',
    endpoints: {
      'tasks.list': { method: 'GET', path: '/api/tasks' },
    },
  },
  // Kịch bản đầu tiên chạy khi mở tab mới.
  scenarios: [
    {
      version: 1,
      id: 'normal',
      name: 'Bình thường',
      fixtures,
      rules: [
        {
          endpoint: 'tasks.list',
          responses: [{ status: 200, fixture: 'tasks' }],
          afterLast: 'repeatLast',
        },
      ],
    },
    {
      version: 1,
      id: 'retry',
      name: 'Lỗi một lần rồi được',
      fixtures,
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
  // Bỏ dữ liệu cũ và tải lại. Được gọi mỗi khi đổi kịch bản.
  refresh: loadTasks,
}
```

`refresh` là hàm tải lại dữ liệu của app bạn, và phải trả về một Promise. Dùng React Query thì viết:

```ts
refresh: () => queryClient.resetQueries(),
```

::: tip Backend đã có Swagger?
Đưa file OpenAPI vào [`openapi`](./cau-hinh#file-api) thì bỏ được cả `endpoints` và `scenarios` ở trên. Panel tự có dữ liệu mẫu cho mọi API trong file.
:::

::: tip Chỉ cần viết kịch bản bình thường
Rỗng, chậm, 500, 403 và lỗi rồi thử lại được đều có sẵn trong panel cho từng màn hình.

App có đăng nhập thì khai báo thêm [`essential`](./cau-hinh#api-thiet-yeu) để chọn lỗi cho mọi API mà app vẫn mở được.
:::

## 4. Khởi động trước khi hiện app

```tsx [src/main.tsx]
import { createRoot } from 'react-dom/client'

const root = createRoot(document.getElementById('root')!)

if (import.meta.env.VITE_PLAYGROUND === '1') {
  const { startPlayground } = await import('@ui-state-playground/core')
  const { config } = await import('./playground.config')
  await startPlayground(config)
}

// Import app sau cùng, vì có app gọi API ngay lúc được import.
const { App } = await import('./App')
root.render(<App />)
```

Ba điều cần giữ đúng:

- Viết điều kiện `=== '1'` ngay tại đó. Nhờ vậy bản build thường bỏ hẳn Playground.
- Chờ `startPlayground` xong rồi mới hiện app. Nếu nó báo lỗi thì đừng hiện app, vì app sẽ gọi API thật.
- Đừng `import` app, router hay file gọi API ở đầu `main.tsx`. Ví dụ `createBrowserRouter` của React Router chạy `loader` ngay khi được import, nên request đó tới API thật trước khi Playground bật. `main.tsx` có nhiều phần như router và provider thì chuyển hết sang một file, rồi import file đó sau cùng.

Lỡ có request gửi sớm thì panel và console của trình duyệt sẽ báo.

## 5. Chạy

::: code-group

```sh [macOS, Linux]
VITE_PLAYGROUND=1 npx vite
```

```powershell [Windows PowerShell]
$env:VITE_PLAYGROUND = '1'; npx vite
```

:::

Mở app, bạn thấy nút **Dữ liệu giả** ở góc dưới màn hình. Bấm vào đó và chọn một kịch bản.

Không thấy nút? Xem [Xử lý sự cố](./xu-ly-su-co).

## Đưa cho QC dùng

Build một bản có Playground rồi đặt lên địa chỉ test. Địa chỉ đó phải là HTTPS.

```sh
VITE_PLAYGROUND=1 npx vite build --outDir dist-test
```

Đừng phát hành thư mục `dist-test` cho người dùng thật.

### Bản dev mọi người cùng dùng

Mặc định, ai mở bản có Playground cũng thấy dữ liệu giả. Team chỉ có một địa chỉ dev thì khai báo thêm `startOff` để mở lên vẫn là API thật:

```ts [src/playground.config.ts]
export const config: PlaygroundConfig = {
  // Chạy trên máy thì bật sẵn, bản đã build thì tắt sẵn.
  startOff: import.meta.env.PROD,
  // ...
}
```

Ai cần dữ liệu giả thì bấm nút **Dữ liệu giả** ở góc dưới. Chỉ tab đó đổi, người khác không bị ảnh hưởng. Xem [Tắt, bật dữ liệu giả](./panel#tat-bat-du-lieu-gia).
