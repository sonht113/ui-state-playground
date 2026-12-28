import { useState } from 'react'
import { useStore } from 'zustand'
import type { Bridge } from '../bridge/bridge.ts'
import type { PlaygroundConfig } from '../index.ts'

const STATUS = {
  pending: 'đang chờ bạn quyết định',
  applying: 'đang áp dụng…',
  applied: 'đã áp dụng',
  applied_unused:
    'đã đổi, nhưng màn hình này không dùng dữ liệu đó. Mở màn hình có dùng để xem kết quả.',
  rejected: 'đã từ chối',
  expired: 'đã hết hạn',
  cancelled: 'đã hủy do mất kết nối',
  failed: 'áp dụng không thành công',
}

type PanelProps = {
  bridge: Bridge
  bridgePort: number
  presets: PlaygroundConfig['endpoint']['presets']
}

export function Panel({ bridge, bridgePort, presets }: PanelProps) {
  const { connection, error, preset, proposal } = useStore(bridge.store)
  const [code, setCode] = useState('')

  return (
    <aside
      aria-label="Playground"
      style={{
        border: '2px solid #7c3aed',
        borderRadius: 8,
        padding: 16,
        maxWidth: 640,
        margin: '32px auto',
        fontFamily: 'system-ui',
      }}
    >
      <strong>MOCK ĐANG BẬT</strong> · preset <code data-testid="preset">{preset}</code>
      {connection === 'paired' ? (
        <p>
          <span data-testid="connection">Đã ghép với Claude</span>{' '}
          <button type="button" onClick={bridge.disconnect}>
            Ngắt kết nối
          </button>
        </p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            bridge.connect(code)
            setCode('')
          }}
        >
          <p>
            <span data-testid="connection">Chưa ghép.</span>{' '}
            <a href={`http://127.0.0.1:${bridgePort}/pair`} target="_blank" rel="noreferrer">
              Mở trang mã ghép
            </a>
          </p>
          <label>
            Mã ghép{' '}
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="off"
              maxLength={32}
              required
            />
          </label>{' '}
          <button type="submit" disabled={connection === 'connecting'}>
            Kết nối
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {proposal && (
        <section aria-label="Đề xuất từ Claude">
          <p>
            Đổi <code>users.list</code> sang <code>{proposal.preset}</code> (
            {presets[proposal.preset].length} dòng):{' '}
            <b data-testid="proposal">{STATUS[proposal.status]}</b>
          </p>
          {proposal.status === 'pending' && (
            <>
              <p>
                Xem trước:{' '}
                {presets[proposal.preset].map((user) => `${user.id} · ${user.name}`).join(', ') ||
                  'danh sách rỗng'}
              </p>
              <button type="button" onClick={bridge.approve}>
                Xác nhận
              </button>{' '}
              <button type="button" onClick={bridge.reject}>
                Từ chối
              </button>
            </>
          )}
        </section>
      )}
    </aside>
  )
}
