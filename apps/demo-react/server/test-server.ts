import { join } from 'node:path'
import { serve } from '../../../tests/support/serve.ts'
import { createApi } from './api.ts'

const server = await serve({
  ...createApi(),
  dist: join(import.meta.dirname, '..', process.env.DIST ?? 'dist'),
  port: Number(process.env.PORT ?? 5173),
  // Only for hosts that forward HTTPS from another machine or container, such as 0.0.0.0.
  host: process.env.HOST,
})
console.log(server.url)
