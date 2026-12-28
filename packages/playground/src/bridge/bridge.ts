import { ServerMessage, type TabMessage, type TabState } from '@ui-state-playground/contracts'
import { createStore } from 'zustand/vanilla'
import type { Session } from '../session.ts'

const PROPOSAL_TTL_MS = 120_000
const ERRORS = {
  invalid_code: 'Mã sai, đã dùng hoặc hết hạn. Lấy mã mới ở trang mã ghép.',
  busy: 'Claude đang ghép với một tab khác.',
}

type BridgeState = {
  connection: 'off' | 'connecting' | 'paired'
  error: string | null
  proposal: TabState['proposal']
}

export type Bridge = ReturnType<typeof createBridge>

export function createBridge(session: Session, bridgePort: number) {
  const store = createStore<BridgeState>(() => ({
    connection: 'off',
    error: null,
    proposal: null,
  }))

  let socket: WebSocket | null = null
  let disconnecting = false
  let expiry: ReturnType<typeof setTimeout> | undefined

  function settle(status: NonNullable<TabState['proposal']>['status']) {
    clearTimeout(expiry)
    const { proposal } = store.getState()
    if (proposal) store.setState({ proposal: { ...proposal, status } })
  }

  // The scenario may be deleted, here or in another tab, before the person decides.
  session.store.subscribe(() => {
    const { proposal } = store.getState()
    if (proposal?.status === 'pending' && !session.find(proposal.preset)) settle('failed')
  })

  function connect(code: string) {
    if (socket) return
    const ws = new WebSocket(`ws://127.0.0.1:${bridgePort}/`)
    const reply = (message: TabMessage) => ws.send(JSON.stringify(message))
    let error: string | null =
      'Không kết nối được MCP server. Kiểm tra Claude đang chạy và quyền mạng cục bộ của trình duyệt.'
    socket = ws
    disconnecting = false
    store.setState({ connection: 'connecting', error: null, proposal: null })

    ws.onopen = () => reply({ type: 'pair', code: code.trim().toUpperCase() })
    ws.onclose = () => {
      socket = null
      if (store.getState().proposal?.status === 'pending') settle('cancelled')
      store.setState({ connection: 'off', error: disconnecting ? null : error })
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
          error = 'Mất kết nối vì Claude đã đóng. Mở lại Claude rồi ghép lại bằng mã mới.'
          store.setState({ connection: 'paired' })
          break
        case 'pair_error':
          error = ERRORS[message.reason]
          break
        case 'get_registry':
          reply({ type: 'registry', requestId: message.requestId, registry: session.registry() })
          break
        case 'get_state': {
          const state = {
            preset: session.store.getState().scenario.id,
            rows: session.countRows(),
            proposal: store.getState().proposal,
          }
          reply({ type: 'state', requestId: message.requestId, state })
          break
        }
        case 'propose': {
          const status = store.getState().proposal?.status
          let result: 'pending' | 'busy' | 'unknown_preset' = 'pending'
          if (!session.find(message.preset)) result = 'unknown_preset'
          else if (status === 'pending' || status === 'applying') result = 'busy'
          else {
            store.setState({ proposal: { preset: message.preset, status: 'pending' } })
            expiry = setTimeout(() => settle('expired'), PROPOSAL_TTL_MS)
          }
          reply({ type: 'proposed', requestId: message.requestId, result })
          break
        }
      }
    }
  }

  const disconnect = () => {
    disconnecting = true
    socket?.close()
  }

  const reject = () => {
    if (store.getState().proposal?.status === 'pending') settle('rejected')
  }

  async function approve() {
    const { proposal } = store.getState()
    if (proposal?.status !== 'pending') return
    clearTimeout(expiry)
    const applying = { ...proposal, status: 'applying' as const }
    store.setState({ proposal: applying })
    const status = await session.apply(proposal.preset)
    // Pairing again clears the proposal, so this result may no longer have a place.
    if (store.getState().proposal === applying) settle(status)
  }

  return { store, connect, disconnect, approve, reject }
}
