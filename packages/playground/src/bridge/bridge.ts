import {
  type Preset,
  type Registry,
  ServerMessage,
  type TabMessage,
  type TabState,
} from '@team/playground-contracts'
import { createStore } from 'zustand/vanilla'
import type { MockState } from '../browser/mock.ts'
import type { PlaygroundConfig, Row } from '../index.ts'

const PROPOSAL_TTL_MS = 120_000
const ERRORS = {
  invalid_code: 'Mã sai, đã dùng hoặc hết hạn. Lấy mã mới ở trang mã ghép.',
  busy: 'Claude đang ghép với một tab khác.',
}

type BridgeState = {
  connection: 'off' | 'connecting' | 'paired'
  error: string | null
  preset: Preset
  proposal: TabState['proposal']
}

export type Bridge = ReturnType<typeof createBridge>

export function createBridge<T extends Row>(
  config: PlaygroundConfig<T>,
  mock: MockState,
  bridgePort: number,
) {
  const { refresh } = config
  const { alias, presets } = config.endpoint
  const registry: Registry = [{ alias, method: 'GET', presets: Object.keys(presets) as Preset[] }]
  const store = createStore<BridgeState>(() => ({
    connection: 'off',
    error: null,
    preset: mock.preset,
    proposal: null,
  }))

  let socket: WebSocket | null = null
  let expiry: ReturnType<typeof setTimeout> | undefined

  function settle(status: NonNullable<TabState['proposal']>['status']) {
    clearTimeout(expiry)
    const { proposal } = store.getState()
    if (proposal) store.setState({ proposal: { ...proposal, status } })
  }

  function connect(code: string) {
    if (socket) return
    const ws = new WebSocket(`ws://127.0.0.1:${bridgePort}/`)
    const reply = (message: TabMessage) => ws.send(JSON.stringify(message))
    let error: string | null =
      'Không kết nối được MCP server. Kiểm tra Claude đang chạy và quyền mạng cục bộ của trình duyệt.'
    socket = ws
    store.setState({ connection: 'connecting', error: null, proposal: null })

    ws.onopen = () => reply({ type: 'pair', code: code.trim().toUpperCase() })
    ws.onclose = () => {
      socket = null
      if (store.getState().proposal?.status === 'pending') settle('cancelled')
      store.setState({ connection: 'off', error })
    }
    ws.onmessage = (event) => {
      let message: ServerMessage
      try {
        message = ServerMessage.parse(JSON.parse(String(event.data)))
      } catch {
        ws.close()
        return
      }
      switch (message.type) {
        case 'paired':
          error = null
          store.setState({ connection: 'paired' })
          break
        case 'pair_error':
          error = ERRORS[message.reason]
          break
        case 'get_registry':
          reply({ type: 'registry', requestId: message.requestId, registry })
          break
        case 'get_state': {
          const { preset, proposal } = store.getState()
          const state = { preset, rowCount: presets[preset].length, proposal }
          reply({ type: 'state', requestId: message.requestId, state })
          break
        }
        case 'propose': {
          const status = store.getState().proposal?.status
          const accepted = status !== 'pending' && status !== 'applying'
          if (accepted) {
            store.setState({ proposal: { preset: message.preset, status: 'pending' } })
            expiry = setTimeout(() => settle('expired'), PROPOSAL_TTL_MS)
          }
          reply({ type: 'proposed', requestId: message.requestId, accepted })
          break
        }
      }
    }
  }

  const disconnect = () => socket?.close()

  const reject = () => {
    if (store.getState().proposal?.status === 'pending') settle('rejected')
  }

  async function approve() {
    const { proposal } = store.getState()
    if (proposal?.status !== 'pending') return
    clearTimeout(expiry)
    const applying = { ...proposal, status: 'applying' as const }
    const servedBefore = mock.served
    mock.preset = proposal.preset
    store.setState({ preset: proposal.preset, proposal: applying })
    // Reported as applied only once the app has received the new data.
    const status = await refresh().then(
      () => (mock.served > servedBefore ? 'applied' : 'applied_unused'),
      () => 'failed' as const,
    )
    // Pairing again clears the proposal, so this result may no longer have a place.
    if (store.getState().proposal === applying) settle(status)
  }

  return { store, connect, disconnect, approve, reject }
}
