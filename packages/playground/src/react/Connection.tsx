import { DEFAULT_BRIDGE_PORT } from '@ui-state-playground/contracts'
import { useState } from 'react'
import { useStore } from 'zustand'
import type { Bridge, BridgeProblem } from '../bridge/bridge.ts'
import { CopyText } from './CopyText.tsx'

const MCP = '@ui-state-playground/mcp@beta'
const ASK = [
  'Liệt kê các API và kịch bản của tab đang kết nối.',
  'Đổi sang kịch bản danh sách rỗng, tôi sẽ xác nhận trong tab.',
]

/** The two ways to register the MCP server, already filled in for the address of this page. */
function setup(bridgePort: number) {
  const env: Record<string, string> = { PLAYGROUND_ORIGINS: location.origin }
  if (bridgePort !== DEFAULT_BRIDGE_PORT) env.PLAYGROUND_PORT = String(bridgePort)
  const flags = Object.entries(env).map(([name, value]) => `--env ${name}=${value}`)
  const server = { command: 'npx', args: ['-y', MCP], env }
  return {
    code: `claude mcp add playground ${flags.join(' ')} -- npx -y ${MCP}`,
    desktop: JSON.stringify({ mcpServers: { playground: server } }, null, 2),
  }
}

const TEXT = {
  invalid_code: 'Mã sai, đã dùng hoặc hết hạn. Lấy mã mới ở trang mã ghép.',
  busy: 'Claude đang ghép với một tab khác.',
  lost: 'Mất kết nối vì Claude đã đóng. Mở lại Claude rồi ghép lại bằng mã mới.',
}

/** The message is below the form, where a small panel would hide it. */
const reveal = (box: HTMLElement | null) => box?.scrollIntoView({ block: 'nearest' })

/** What went wrong and what to do about it, for the address of this page. */
function Problem({ problem, bridgePort }: { problem: BridgeProblem; bridgePort: number }) {
  if (problem === 'unknown_origin') {
    return (
      <div role="alert" className="error" ref={reveal}>
        <p>
          <b>Claude chưa nhận địa chỉ của trang này:</b> <code>{location.origin}</code>
        </p>
        <p>Claude Code: chạy hai lệnh này trong Terminal, rồi mở lại Claude Code.</p>
        <CopyText
          label="lệnh khai báo lại"
          text={`claude mcp remove playground\n${setup(bridgePort).code}`}
        />
        <p>
          Claude Desktop: thêm địa chỉ trên vào <code>PLAYGROUND_ORIGINS</code> trong file cấu hình,
          rồi thoát hẳn và mở lại.
        </p>
        <p>
          Đang dùng cả địa chỉ khác thì ghi chung, cách nhau bằng dấu phẩy. Trang mã ghép có danh
          sách đang được nhận.
        </p>
      </div>
    )
  }
  if (problem === 'unreachable') {
    return (
      <div role="alert" className="error" ref={reveal}>
        <p>
          <b>Không kết nối được MCP server ở cổng {bridgePort}.</b> Thử mở trang mã ghép:
        </p>
        <ul>
          <li>
            <b>Không mở được:</b> Claude chưa chạy hoặc chưa khai báo. Làm bước 1 rồi mở lại Claude.
          </li>
          <li>
            <b>Mở được:</b> cho phép trình duyệt truy cập ứng dụng trên máy, và kiểm tra danh sách
            địa chỉ ở trang đó có <code>{location.origin}</code>.
          </li>
          {location.protocol === 'https:' && (
            <li>
              <b>Đang dùng Safari:</b> Safari chặn trang HTTPS nối tới Claude trên máy. Mở app bằng
              Chrome hoặc Firefox để ghép.
            </li>
          )}
        </ul>
      </div>
    )
  }
  return (
    <p role="alert" className="error" ref={reveal}>
      {TEXT[problem]}
    </p>
  )
}

export function Connection({ bridge, bridgePort }: { bridge: Bridge; bridgePort: number }) {
  const { connection, problem } = useStore(bridge.store)
  const [code, setCode] = useState('')
  if (connection === 'paired') {
    return (
      <section>
        <div className="paired">
          <span className="dot on" />
          <b data-testid="connection">Đã ghép với Claude</b>
          <button type="button" onClick={bridge.disconnect}>
            Ngắt kết nối
          </button>
        </div>
        <p className="muted">
          Claude chỉ đề xuất. Bạn bấm <b>Xác nhận</b> thì tab này mới đổi. Thử nhắn cho Claude:
        </p>
        {ASK.map((text) => (
          <CopyText key={text} label="câu hỏi" text={text} />
        ))}
      </section>
    )
  }

  const { code: command, desktop } = setup(bridgePort)
  return (
    <section>
      <p className="muted">
        <span data-testid="connection">Chưa ghép.</span> Không bắt buộc: mọi thứ khác vẫn dùng được
        khi không có Claude.
      </p>
      <ol className="steps">
        <li>
          <b>Khai báo cho Claude, chỉ làm một lần</b>
          <p className="muted">Chạy trong Terminal, rồi mở lại Claude Code:</p>
          <CopyText label="lệnh cho Claude Code" text={command} />
          <details>
            <summary>Dùng Claude Desktop</summary>
            <p className="muted">
              Dán vào Settings → Developer → Edit Config, rồi thoát hẳn và mở lại Claude.
            </p>
            <CopyText label="cấu hình cho Claude Desktop" text={desktop} />
          </details>
        </li>
        <li>
          <b>Lấy mã ghép</b>
          <p>
            <a href={`http://127.0.0.1:${bridgePort}/pair`} target="_blank" rel="noreferrer">
              Mở trang mã ghép
            </a>
          </p>
        </li>
        <li>
          <b>Nhập mã vào đây</b>
          <form
            className="row"
            onSubmit={(event) => {
              event.preventDefault()
              bridge.connect(code)
              setCode('')
            }}
          >
            <input
              aria-label="Mã ghép"
              placeholder="Mã 8 ký tự"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="off"
              maxLength={32}
              required
            />
            <button type="submit" className="primary" disabled={connection === 'connecting'}>
              Kết nối
            </button>
          </form>
        </li>
      </ol>
      {problem && <Problem problem={problem} bridgePort={bridgePort} />}
    </section>
  )
}
