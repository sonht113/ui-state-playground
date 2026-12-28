#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { DEFAULT_BRIDGE_PORT, Preset } from '@team/playground-contracts'
import { Bridge, BridgeError, parseOrigins } from './bridge.ts'

const bridge = new Bridge(
  parseOrigins(process.env.PLAYGROUND_ORIGINS ?? 'http://localhost:5173,http://localhost:5174'),
  Number(process.env.PLAYGROUND_PORT ?? DEFAULT_BRIDGE_PORT),
)
const server = new McpServer({ name: 'ui-state-playground', version: '0.0.0' })

const HINT = {
  disconnected:
    'Chưa có tab nào được ghép. Người dùng cần mở trang mã ghép từ tab test và nhập mã vào tab.',
  port_busy: 'Một client khác đang giữ cổng của Playground. Đóng client đó rồi thử lại.',
  timeout: 'Tab không trả lời. Gọi get_scenario_state để kiểm tra lại, không tự gửi lại đề xuất.',
}

async function reply(run: () => Promise<object>) {
  try {
    return { content: [{ type: 'text' as const, text: JSON.stringify(await run()) }] }
  } catch (error) {
    if (!(error instanceof BridgeError)) throw error
    const text = JSON.stringify({ status: error.code, message: HINT[error.code] })
    return { content: [{ type: 'text' as const, text }], isError: true }
  }
}

server.registerTool(
  'list_endpoints',
  {
    description: 'Liệt kê API đã đăng ký của tab test đang ghép: alias, method và tên preset.',
    annotations: { readOnlyHint: true },
  },
  () =>
    reply(async () => {
      const answer = await bridge.ask({ type: 'get_registry' })
      return { endpoints: answer.type === 'registry' ? answer.registry : [] }
    }),
)

server.registerTool(
  'apply_scenario',
  {
    description:
      'Đề xuất đổi dữ liệu giả của users.list sang một preset. Chỉ tạo đề xuất: người dùng phải xác nhận trong tab. Sau đó gọi get_scenario_state để biết kết quả.',
    inputSchema: { preset: Preset },
  },
  ({ preset }) =>
    reply(async () => {
      const answer = await bridge.ask({ type: 'propose', preset })
      return answer.type === 'proposed' && answer.accepted
        ? { status: 'pending', preset }
        : { status: 'busy', message: 'Tab còn một đề xuất đang chờ quyết định hoặc đang áp dụng.' }
    }),
)

server.registerTool(
  'get_scenario_state',
  {
    description:
      'Đọc trạng thái từ tab đang ghép: preset hiện tại, số dòng giả và kết quả đề xuất gần nhất. applied_unused nghĩa là đã đổi nhưng màn hình đang mở không gọi API này: hãy nhắc người dùng mở màn hình có dùng.',
    annotations: { readOnlyHint: true },
  },
  () =>
    reply(async () => {
      const answer = await bridge.ask({ type: 'get_state' })
      return answer.type === 'state' ? { status: 'connected', ...answer.state } : {}
    }),
)

// stdout belongs to the MCP protocol, so diagnostics go to stderr.
bridge.listen().catch(() => console.error(HINT.port_busy))
process.stdin.on('end', () => process.exit(0))
await server.connect(new StdioServerTransport())
