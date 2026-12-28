import { useState } from 'react'
import { BRIDGE_PORT } from '../../shared/protocol.ts'
import { useStore } from '../store.ts'
import { approve, bridgeStore, connect, disconnect, reject } from './bridge.ts'
import { PRESETS } from './mock.ts'

const STATUS = {
  pending: 'đang chờ bạn quyết định',
  applied: 'đã áp dụng',
  rejected: 'đã từ chối',
  expired: 'đã hết hạn',
  cancelled: 'đã hủy do mất kết nối',
  failed: 'áp dụng không thành công',
}

export function Panel() {
  const { connection, error, preset, proposal } = useStore(bridgeStore)
  const [code, setCode] = useState('')

  return (
    <aside aria-label="Playground" style={{ border: '2px solid #7c3aed', borderRadius: 8, padding: 16, marginTop: 32 }}>
      <strong>MOCK ĐANG BẬT</strong> · preset <code data-testid="preset">{preset}</code>
      {connection === 'paired' ? (
        <p>
          <span data-testid="connection">Đã ghép với Claude</span>{' '}
          <button type="button" onClick={disconnect}>Ngắt kết nối</button>
        </p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            connect(code)
            setCode('')
          }}
        >
          <p>
            <span data-testid="connection">Chưa ghép.</span>{' '}
            <a href={`http://127.0.0.1:${BRIDGE_PORT}/pair`} target="_blank" rel="noreferrer">Mở trang mã ghép</a>
          </p>
          <label>
            Mã ghép{' '}
            <input value={code} onChange={(event) => setCode(event.target.value)} autoComplete="off" maxLength={32} required />
          </label>{' '}
          <button type="submit" disabled={connection === 'connecting'}>Kết nối</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {proposal && (
        <section aria-label="Đề xuất từ Claude">
          <p>
            Đổi <code>users.list</code> sang <code>{proposal.preset}</code> ({PRESETS[proposal.preset].length} dòng):{' '}
            <b data-testid="proposal">{STATUS[proposal.status]}</b>
          </p>
          {proposal.status === 'pending' && (
            <>
              <p>Xem trước: {PRESETS[proposal.preset].map((user) => `${user.id} · ${user.name}`).join(', ') || 'danh sách rỗng'}</p>
              <button type="button" onClick={approve}>Xác nhận</button>{' '}
              <button type="button" onClick={reject}>Từ chối</button>
            </>
          )}
        </section>
      )}
    </aside>
  )
}
