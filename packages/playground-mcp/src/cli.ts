#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { DEFAULT_BRIDGE_PORT, ScenarioId } from '@ui-state-playground/contracts'
import packageJson from '../package.json' with { type: 'json' }
import { Bridge, BridgeError, parseOrigins } from './bridge.ts'

const bridge = new Bridge(
  parseOrigins(process.env.PLAYGROUND_ORIGINS ?? 'http://localhost:5173,http://localhost:5174'),
  Number(process.env.PLAYGROUND_PORT ?? DEFAULT_BRIDGE_PORT),
)
const server = new McpServer({ name: 'ui-state-playground', version: packageJson.version })

const HINT = {
  disconnected:
    'Chưa có tab nào được ghép. Người dùng cần mở trang mã ghép từ tab test và nhập mã vào tab.',
  port_busy: 'Một client khác đang giữ cổng của Playground. Đóng client đó rồi thử lại.',
  timeout: 'Tab không trả lời. Gọi get_scenario_state để kiểm tra lại, không tự gửi lại đề xuất.',
}

const REFUSED = {
  busy: 'Tab còn một đề xuất đang chờ quyết định hoặc đang áp dụng.',
  unknown_preset: 'Tab không có kịch bản này. Gọi list_endpoints để lấy danh sách id.',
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
    description:
      'Liệt kê API đã đăng ký (alias, method) và các kịch bản có sẵn (id, name) của tab test đang ghép.',
    annotations: { readOnlyHint: true },
  },
  () =>
    reply(async () => {
      const answer = await bridge.ask({ type: 'get_registry' })
      return answer.type === 'registry' ? answer.registry : {}
    }),
)

server.registerTool(
  'apply_scenario',
  {
    description:
      'Đề xuất chạy một kịch bản có sẵn từ đầu, dùng id lấy từ list_endpoints. Chỉ tạo đề xuất: người dùng phải xác nhận trong tab. Sau đó gọi get_scenario_state để biết kết quả.',
    inputSchema: { preset: ScenarioId },
  },
  ({ preset }) =>
    reply(async () => {
      const answer = await bridge.ask({ type: 'propose', preset })
      const result = answer.type === 'proposed' ? answer.result : 'busy'
      return result === 'pending'
        ? { status: result, preset }
        : { status: result, message: REFUSED[result] }
    }),
)

server.registerTool(
  'get_scenario_state',
  {
    description:
      'Đọc trạng thái từ tab đang ghép: preset hiện tại, số dòng giả còn lại và kết quả đề xuất gần nhất. applied_unused nghĩa là đã đổi nhưng màn hình đang mở không gọi API này: hãy nhắc người dùng mở màn hình có dùng.',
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
