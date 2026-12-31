---
layout: page
title: UI State Playground
titleTemplate: Xem mọi trạng thái của giao diện
---

<Home>

::: code-group

```ts [playground.config.ts]
import type { PlaygroundConfig } from '@ui-state-playground/core'
import { loadOrders } from './orders'

export const config: PlaygroundConfig = {
  api: {
    prefix: '/api/',
    endpoints: {
      'orders.list': { method: 'GET', path: '/api/orders' },
    },
  },
  scenarios: [
    {
      version: 1,
      id: 'normal',
      name: 'Bình thường',
      fixtures: { orders: [{ id: 1042, total: 1890000 }] },
      rules: [
        {
          endpoint: 'orders.list',
          responses: [{ status: 200, fixture: 'orders' }],
          afterLast: 'repeatLast',
        },
      ],
    },
  ],
  refresh: loadOrders,
}
```

```tsx [main.tsx]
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

```ts [vite.config.ts]
import { playground } from '@ui-state-playground/core/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), playground()],
})
```

:::

</Home>
