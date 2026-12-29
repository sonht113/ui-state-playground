# Project mẫu

App React + Vite nhỏ có gắn UI State Playground, cài từ npm như một app thật.

```sh
npm install
npm run dev        # mở http://localhost:5175
```

Bấm nút **Dữ liệu giả** ở góc dưới để đổi kịch bản. Phần cần xem: `vite.config.ts`, `src/main.tsx` và `src/playground.config.ts`.

Không chạy được `npm run dev` trên Windows thì dùng PowerShell: `$env:VITE_PLAYGROUND = '1'; npx vite --port 5175`.

Hướng dẫn đầy đủ: https://sonht113.github.io/ui-state-playground/
