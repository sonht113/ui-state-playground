import { playground } from '@ui-state-playground/core/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// For `vite` on its own. The test server must be running to answer these.
const testServer = 'http://localhost:5173'

export default defineConfig({
  plugins: [react(), playground()],
  server: { proxy: { '/api/': testServer, '/__test/': testServer } },
})
