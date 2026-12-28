import type { Preset } from '@team/playground-contracts'
import { HttpResponse, http, type JsonBodyType } from 'msw'
import { setupWorker } from 'msw/browser'
import type { PlaygroundConfig, Row } from '../index.ts'

export type MockState = {
  preset: Preset
  /** How many times the app has been given the endpoint's data. */
  served: number
}

const WORKER_URL = '/mockServiceWorker.js'

// Registering over the app's own worker would silently replace it.
async function assertNoOtherWorker() {
  const registration = await navigator.serviceWorker.getRegistration('/')
  const workers = [registration?.installing, registration?.waiting, registration?.active]
  const other = workers.find(
    (worker) => worker && new URL(worker.scriptURL).pathname !== WORKER_URL,
  )
  if (other) {
    throw new Error(
      `App đã có service worker khác (${new URL(other.scriptURL).pathname}). Tắt nó trong bản test rồi tải lại trang.`,
    )
  }
}

export async function startMock<T extends Row>(
  { apiPrefix, endpoint }: PlaygroundConfig<T>,
  mock: MockState,
) {
  await assertNoOtherWorker()
  const worker = setupWorker(
    http.get(endpoint.path, ({ request }) => {
      mock.served++
      const rows = endpoint.presets[mock.preset]
      const body = endpoint.respond ? endpoint.respond(rows, new URL(request.url)) : rows
      return HttpResponse.json(body as JsonBodyType)
    }),
    // Anything else under the API prefix is blocked instead of reaching the server.
    http.all(`${apiPrefix}*`, () => HttpResponse.json({ code: 'MOCK_UNHANDLED' }, { status: 501 })),
  )
  await worker.start({
    serviceWorker: { url: WORKER_URL },
    quiet: true,
    onUnhandledFrame: 'bypass',
  })
  // A hard reload leaves the page uncontrolled, and its requests would reach the real API.
  if (!navigator.serviceWorker.controller) {
    throw new Error('Service worker chưa kiểm soát trang. Hãy tải lại trang bình thường.')
  }
}
