import { playground } from '@team/playground/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// For `vite` on its own. The test server must be running to answer these.
const testServer = process.env.TEST_SERVER ?? 'http://localhost:5174'

export default defineConfig({
  plugins: [react(), playground()],
  server: { proxy: { '/api/': testServer, '/__test/': testServer } },
})
