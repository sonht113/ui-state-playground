import type { Preset } from '@team/playground-contracts'
import { HttpResponse, http } from 'msw'
import { setupWorker } from 'msw/browser'
import type { PlaygroundConfig } from '../index.ts'

export type MockState = { preset: Preset }

export async function startMock({ apiPrefix, endpoint }: PlaygroundConfig, mock: MockState) {
  const worker = setupWorker(
    http.get(endpoint.path, () => HttpResponse.json(endpoint.presets[mock.preset])),
    // Anything else under the API prefix is blocked instead of reaching the server.
    http.all(`${apiPrefix}*`, () => HttpResponse.json({ code: 'MOCK_UNHANDLED' }, { status: 501 })),
  )
  await worker.start({ quiet: true, onUnhandledFrame: 'bypass' })
  // A hard reload leaves the page uncontrolled, and its requests would reach the real API.
  if (!navigator.serviceWorker.controller) {
    throw new Error('Service worker chưa kiểm soát trang. Hãy tải lại trang bình thường.')
  }
}
