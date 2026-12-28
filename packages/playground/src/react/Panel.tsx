import type { Scenario } from '@team/playground-contracts'
import { useState } from 'react'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import type { Bridge } from '../bridge/bridge.ts'
import type { Session } from '../session.ts'

const STATUS = {
  pending: 'đang chờ bạn quyết định',
  applying: 'đang áp dụng…',
  applied: 'đã áp dụng',
  applied_unused:
    'đã đổi, nhưng màn hình này không dùng dữ liệu đó. Mở màn hình có dùng để xem kết quả.',
  replaced: 'đã bị thay bằng kịch bản khác',
  rejected: 'đã từ chối',
  expired: 'đã hết hạn',
  cancelled: 'đã hủy do mất kết nối',
  failed: 'áp dụng không thành công',
}

type PanelProps = {
  session: Session
  bridge: Bridge
  bridgePort: number
  blockedWorker: StoreApi<string | null>
}

export function Panel({ session, bridge, bridgePort, blockedWorker }: PanelProps) {
  const { connection, error, proposal } = useStore(bridge.store)
  const { scenario, applying } = useStore(session.store)
  const blocked = useStore(blockedWorker)
  const [code, setCode] = useState('')
  const proposed = session.scenarios.find(({ id }) => id === proposal?.preset)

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
      <strong>MOCK ĐANG BẬT</strong> · <code data-testid="preset">{scenario.id}</code>
      {applying && <span role="status"> đang tải dữ liệu…</span>}
      <p>
        <label>
          Kịch bản{' '}
          <select value={scenario.id} onChange={(event) => session.apply(event.target.value)}>
            {session.scenarios.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>{' '}
        <button type="button" onClick={() => session.apply(scenario.id)}>
          Chạy lại
        </button>
      </p>
      {blocked && (
        <p role="status">
          Đã chặn app đăng ký service worker <code>{blocked}</code>, vì nó sẽ làm request đi tới API
          thật.
        </p>
      )}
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
      {proposal && proposed && (
        <section aria-label="Đề xuất từ Claude">
          <p>
            Chạy kịch bản <b>{proposed.name}</b>:{' '}
            <b data-testid="proposal">{STATUS[proposal.status]}</b>
          </p>
          {proposal.status === 'pending' && (
            <>
              <Preview scenario={proposed} />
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

function Preview({ scenario }: { scenario: Scenario }) {
  return (
    <ul>
      {Object.entries(scenario.fixtures).map(([name, rows]) => (
        <li key={name}>
          Dữ liệu <code>{name}</code>: {rows.length} dòng
        </li>
      ))}
      {scenario.rules.map(({ endpoint, params, responses, afterLast }) => {
        const target = [endpoint, ...Object.entries(params ?? {}).map((pair) => pair.join('='))]
        return (
          <li key={target.join(' ')}>
            <code>{target.join(' ')}</code>:{' '}
            {responses
              .map(({ status, delayMs }) => (delayMs ? `${status} sau ${delayMs} ms` : status))
              .join(' → ')}
            {afterLast === 'block' && ', hết lượt thì chặn'}
          </li>
        )
      })}
    </ul>
  )
}
