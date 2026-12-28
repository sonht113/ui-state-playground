import { http, HttpResponse } from 'msw'
import { setupWorker } from 'msw/browser'
import type { Preset } from '../../shared/protocol.ts'
import type { User } from '../users.ts'

export const PRESETS: Record<Preset, User[]> = {
  normal: [
    { id: 7, name: 'Minh Anh' },
    { id: 42, name: 'Lan Hương' },
  ],
  empty: [],
}

let current: Preset = 'normal'
export const getPreset = () => current
export const setPreset = (preset: Preset) => {
  current = preset
}

const worker = setupWorker(
  http.get('/api/users', () => HttpResponse.json(PRESETS[current])),
  // Anything else under /api/ is blocked instead of reaching the server.
  http.all('/api/*', () => HttpResponse.json({ code: 'MOCK_UNHANDLED' }, { status: 501 })),
)

export async function startMock() {
  await worker.start({ quiet: true, onUnhandledFrame: 'bypass' })
  // A hard reload leaves the page uncontrolled, and its requests would reach the real API.
  if (!navigator.serviceWorker.controller) {
    throw new Error('Service worker chưa kiểm soát trang. Hãy tải lại trang bình thường.')
  }
}
