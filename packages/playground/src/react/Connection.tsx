import { useState } from 'react'
import { useStore } from 'zustand'
import type { Bridge } from '../bridge/bridge.ts'

export function Connection({ bridge, bridgePort }: { bridge: Bridge; bridgePort: number }) {
  const { connection, error } = useStore(bridge.store)
  const [code, setCode] = useState('')

  return (
    <section>
      <h2>Claude</h2>
      {connection === 'paired' ? (
        <div className="row">
          <span data-testid="connection">Đã ghép với Claude</span>
          <button type="button" onClick={bridge.disconnect}>
            Ngắt kết nối
          </button>
        </div>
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
          <div className="row">
            <label>
              Mã ghép
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                autoComplete="off"
                maxLength={32}
                required
              />
            </label>
            <button type="submit" disabled={connection === 'connecting'}>
              Kết nối
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  )
}
