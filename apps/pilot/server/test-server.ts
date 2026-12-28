import { join } from 'node:path'
import { serve } from '../../../tests/support/serve.ts'
import { createApi } from './api.ts'

const server = await serve({
  ...createApi(),
  dist: join(import.meta.dirname, '..', process.env.DIST ?? 'dist'),
  port: Number(process.env.PORT ?? 5174),
})
console.log(server.url)
