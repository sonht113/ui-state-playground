import type { PlaygroundConfig } from '@ui-state-playground/core'
import { loadTasks } from './tasks'

const fixtures = {
  tasks: [
    { id: 1, title: 'Kiểm tra màn hình đăng nhập' },
    { id: 2, title: 'Viết báo cáo lỗi' },
  ],
}
const ok = { status: 200, fixture: 'tasks' }
const scenario = (id: string, name: string, responses: object[], data: object = fixtures) => ({
  version: 1,
  id,
  name,
  fixtures: data,
  rules: [{ endpoint: 'tasks.list', responses, afterLast: 'repeatLast' }],
})

const port = import.meta.env.VITE_BRIDGE_PORT

export const config: PlaygroundConfig = {
  api: {
    prefix: '/api/',
    endpoints: { 'tasks.list': { method: 'GET', path: '/api/tasks' } },
  },
  // The first one runs when the page opens.
  scenarios: [
    scenario('normal', 'Bình thường', [ok]),
    scenario('empty', 'Danh sách rỗng', [ok], { tasks: [] }),
    scenario('slow', 'Tải chậm 3 giây', [{ ...ok, delayMs: 3000 }]),
    scenario('retry', 'Lỗi 500 một lần rồi thành công', [
      { status: 500, body: { code: 'SERVER_ERROR' } },
      ok,
    ]),
  ],
  refresh: loadTasks,
  // Leave this out to use the default port of the MCP server.
  bridgePort: port ? Number(port) : undefined,
}
