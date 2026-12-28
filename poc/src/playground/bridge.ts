import {
  BRIDGE_PORT,
  ServerMessage,
  type Preset,
  type Registry,
  type TabMessage,
  type TabState,
} from '../../shared/protocol.ts'
import { createStore } from '../store.ts'
import { loadUsers } from '../users.ts'
import { getPreset, PRESETS, setPreset } from './mock.ts'

const PROPOSAL_TTL_MS = 120_000
const REGISTRY: Registry = [
  { alias: 'users.list', method: 'GET', presets: Object.keys(PRESETS) as Preset[] },
]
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

export const bridgeStore = createStore<BridgeState>({
  connection: 'off',
  error: null,
  preset: getPreset(),
  proposal: null,
})
const patch = (next: Partial<BridgeState>) => bridgeStore.set({ ...bridgeStore.get(), ...next })

let socket: WebSocket | null = null
let expiry: ReturnType<typeof setTimeout> | undefined

function settle(status: NonNullable<TabState['proposal']>['status']) {
  clearTimeout(expiry)
  const { proposal } = bridgeStore.get()
  if (proposal) patch({ proposal: { ...proposal, status } })
}

export function connect(code: string) {
  if (socket) return
  const ws = new WebSocket(`ws://127.0.0.1:${BRIDGE_PORT}/`)
  const reply = (message: TabMessage) => ws.send(JSON.stringify(message))
  let error: string | null = 'Không kết nối được MCP server. Kiểm tra Claude đang chạy và quyền mạng cục bộ của trình duyệt.'
  socket = ws
  patch({ connection: 'connecting', error: null, proposal: null })

  ws.onopen = () => reply({ type: 'pair', code: code.trim().toUpperCase() })
  ws.onclose = () => {
    socket = null
    if (bridgeStore.get().proposal?.status === 'pending') settle('cancelled')
    patch({ connection: 'off', error })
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
        patch({ connection: 'paired' })
        break
      case 'pair_error':
        error = ERRORS[message.reason]
        break
      case 'get_registry':
        reply({ type: 'registry', requestId: message.requestId, registry: REGISTRY })
        break
      case 'get_state': {
        const { preset, proposal } = bridgeStore.get()
        const state = { preset, rowCount: PRESETS[preset].length, proposal }
        reply({ type: 'state', requestId: message.requestId, state })
        break
      }
      case 'propose': {
        const accepted = bridgeStore.get().proposal?.status !== 'pending'
        if (accepted) {
          patch({ proposal: { preset: message.preset, status: 'pending' } })
          expiry = setTimeout(() => settle('expired'), PROPOSAL_TTL_MS)
        }
        reply({ type: 'proposed', requestId: message.requestId, accepted })
        break
      }
    }
  }
}

export const disconnect = () => socket?.close()

export const reject = () => {
  if (bridgeStore.get().proposal?.status === 'pending') settle('rejected')
}

export async function approve() {
  const { proposal } = bridgeStore.get()
  if (proposal?.status !== 'pending') return
  clearTimeout(expiry)
  setPreset(proposal.preset)
  patch({ preset: proposal.preset })
  try {
    // Reported as applied only once the app has received the new data.
    const users = await loadUsers()
    settle(users.length === PRESETS[proposal.preset].length ? 'applied' : 'failed')
  } catch {
    settle('failed')
  }
}
