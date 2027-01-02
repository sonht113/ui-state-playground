import { NETWORK_ERROR } from '@ui-state-playground/contracts'
import { http, HttpResponse, type JsonBodyType } from 'msw'
import { setupWorker } from 'msw/browser'
import type { Session } from '../session.ts'
import { readBody } from './body.ts'

// Set once on start, from the address where the app serves the worker.
let workerUrl = '/mockServiceWorker.js'
const RELOADED_KEY = 'playground:reloaded'
const START_TIMEOUT_MS = 10_000
/** The worker does almost nothing while it activates, so this is plenty. */
const ACTIVATE_MS = 1000
const NOT_READY = 'Service worker chưa sẵn sàng. Đóng các tab khác của app rồi tải lại trang.'

const isMockWorker = (worker: ServiceWorker | null | undefined) =>
  !!worker && new URL(worker.scriptURL).pathname === workerUrl

// Registering over the app's own worker would silently replace it.
async function assertNoOtherWorker() {
  // The registration that applies to this page, which may be narrower than `/`.
  const registration = await navigator.serviceWorker.getRegistration()
  const workers = [registration?.installing, registration?.waiting, registration?.active]
  const other = workers.find((worker) => worker && !isMockWorker(worker))
  if (other) {
    throw new Error(
      `App đã có service worker khác (${new URL(other.scriptURL).pathname}). Tắt nó trong bản test rồi tải lại trang.`,
    )
  }
}

const RELOAD_AFTER_MS = 3000
let leaving = false
const silence = new AbortController()

/** From here on nothing the page sends can reach the real API, nor what is still on its way. */
function stopSending() {
  document.documentElement.inert = true
  navigator.sendBeacon = () => false
  silence.abort()
}

/** Set on start, because libraries may keep the functions they find then. */
function watchRequests() {
  const { signal } = silence
  const { fetch } = window
  const { prototype } = XMLHttpRequest
  const { send } = prototype

  const watchedFetch: typeof fetch = async (input, init) => {
    if (signal.aborted) return new Promise<never>(() => {})
    const request = new Request(input, init)
    return fetch(request, { signal: AbortSignal.any([request.signal, signal]) })
  }
  const watchedSend: typeof send = function (this: XMLHttpRequest, body) {
    if (signal.aborted) return
    send.call(this, body)
    const cancel = () => this.abort()
    signal.addEventListener('abort', cancel)
    this.addEventListener('loadend', () => signal.removeEventListener('abort', cancel), {
      once: true,
    })
  }
  window.fetch = watchedFetch
  prototype.send = watchedSend
  return () => {
    // Left alone when something else has wrapped them since. They work as usual then.
    if (window.fetch === watchedFetch) window.fetch = fetch
    if (prototype.send === watchedSend) prototype.send = send
  }
}

/** The reload can take a second to begin, so the page is silenced first. */
function reloadSafely() {
  if (leaving) return
  leaving = true
  stopSending()
  location.reload()
}

/**
 * Keeps this page under the mock worker. Without it, a worker the app registers later
 * would take over and requests would reach the real API.
 */
function keepControl(
  registration: ServiceWorkerRegistration | undefined,
  onBlocked: (scriptPath: string) => void,
) {
  const container = navigator.serviceWorker
  const register = container.register.bind(container)

  container.register = async (scriptURL, options) => {
    const script = new URL(scriptURL, document.baseURI)
    const scope = new URL(options?.scope ?? new URL('./', script), document.baseURI)
    // Workers for other paths, such as push notifications, do not affect this page.
    if (!location.href.startsWith(scope.href)) return register(scriptURL, options)
    onBlocked(script.pathname)
    throw new Error(`Playground không cho đăng ký ${script.pathname} khi đang giả lập API.`)
  }

  // Another tab can still replace the worker. Starting again reports it and stops the app.
  const onChange = () => {
    if (!isMockWorker(container.controller)) reloadSafely()
  }
  // The page hears about a new controller only after requests have begun to pass it, so it goes
  // silent as soon as the other worker is being installed. Chrome often hangs when the page
  // reloads while the workers change places, so that waits for `onChange`.
  const onUpdate = () => {
    const next = registration?.installing ?? registration?.waiting
    if (!next || isMockWorker(next)) return
    stopSending()
    // The other worker may fail to install, or wait for all tabs to close.
    setTimeout(reloadSafely, RELOAD_AFTER_MS)
  }
  // A page restored from the back/forward cache may be unknown to a restarted worker.
  const onShow = (event: PageTransitionEvent) => {
    if (event.persisted) reloadSafely()
  }
  const unwatch = watchRequests()
  // Firefox sends what a page asks for while it is being left straight to the server, past the
  // worker. Added before the app is loaded, so this runs before the app's own listeners.
  window.addEventListener('pagehide', stopSending, true)
  registration?.addEventListener('updatefound', onUpdate)
  onUpdate()
  container.addEventListener('controllerchange', onChange)
  window.addEventListener('pageshow', onShow)
  return () => {
    Reflect.deleteProperty(container, 'register')
    registration?.removeEventListener('updatefound', onUpdate)
    container.removeEventListener('controllerchange', onChange)
    window.removeEventListener('pageshow', onShow)
    window.removeEventListener('pagehide', stopSending, true)
    unwatch()
  }
}

/**
 * Tells the worker whether the API requests of this page may ever reach the network. Repeats it,
 * because the first message may go to an older worker that is about to be replaced.
 */
async function setGuard(type: 'PLAYGROUND_GUARD' | 'PLAYGROUND_RELEASE', baseUrl: string) {
  const deadline = Date.now() + START_TIMEOUT_MS
  while (Date.now() < deadline) {
    const { port1, port2 } = new MessageChannel()
    const answered = new Promise<boolean>((resolve) => {
      port1.onmessage = () => resolve(true)
      setTimeout(() => resolve(false), 500)
    })
    navigator.serviceWorker.controller?.postMessage({ type, baseUrl }, [port2])
    if (await answered) return
  }
  throw new Error(NOT_READY)
}

/**
 * Safari may never tell a tab that the worker is ready when another tab was starting it at that
 * moment. The state stays wrong until the page is loaded again.
 */
function watchForStuckWorker() {
  let timer: ReturnType<typeof setInterval> | undefined
  const stuck = new Promise<'stuck'>((resolve) => {
    // Once is enough. After that the start gets all the time it has.
    if (sessionStorage.getItem(RELOADED_KEY)) return
    let since: number | undefined
    timer = setInterval(() => {
      if (navigator.serviceWorker.controller?.state !== 'activating') since = undefined
      else if (since === undefined) since = Date.now()
      else if (Date.now() - since >= ACTIVATE_MS) resolve('stuck')
    }, 100)
  })
  return { stuck, stop: () => clearInterval(timer) }
}

/** For what only a new page can fix. Throws when that has been tried already. */
async function reloadOnce(problem: string) {
  if (sessionStorage.getItem(RELOADED_KEY)) {
    sessionStorage.removeItem(RELOADED_KEY)
    throw new Error(problem)
  }
  sessionStorage.setItem(RELOADED_KEY, '1')
  location.reload()
  await new Promise(() => {})
}

export async function startMock(options: {
  /** Every request under this address is answered here, never by the server. */
  baseUrl: string
  workerUrl?: string
  handle: Session['handle']
  onWorkerBlocked: (scriptPath: string) => void
}) {
  // Missing on pages opened over plain HTTP, except localhost.
  if (!('serviceWorker' in navigator)) {
    throw new Error('Trình duyệt không cho dùng service worker. Mở app bằng HTTPS hoặc localhost.')
  }
  if (options.workerUrl) workerUrl = new URL(options.workerUrl, location.origin).pathname
  await assertNoOtherWorker()

  const worker = setupWorker(
    http.all(`${options.baseUrl}*`, async ({ request }) => {
      try {
        const { method, url } = request
        const { status, body, response } = await options.handle({
          method,
          url,
          readBody: (withFiles) => readBody(request, withFiles),
        })
        if (response) return response
        if (status === NETWORK_ERROR) return HttpResponse.error()
        return body === undefined
          ? new HttpResponse(null, { status })
          : HttpResponse.json(body as JsonBodyType, { status })
      } catch (error) {
        // The scenario was changed while this request waited.
        if (error instanceof DOMException) return HttpResponse.error()
        throw error
      }
    }),
  )
  // Chrome may keep a new worker waiting for the previous one. Say so instead of staying blank.
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), START_TIMEOUT_MS)
  })
  const start = worker.start({
    serviceWorker: { url: workerUrl },
    quiet: true,
    onUnhandledFrame: 'bypass',
  })
  const { stuck, stop } = watchForStuckWorker()
  let started: unknown
  try {
    started = await Promise.race([start, timeout, stuck])
  } catch (cause) {
    throw new Error(`Không chạy được ${workerUrl}. Kiểm tra bản build test có file này.`, {
      cause,
    })
  } finally {
    clearTimeout(timer)
    stop()
  }
  if (started === 'stuck') await reloadOnce(NOT_READY)
  if (started === 'timeout') {
    sessionStorage.removeItem(RELOADED_KEY)
    throw new Error(NOT_READY)
  }

  if (!navigator.serviceWorker.controller) {
    // A hard reload leaves the page uncontrolled. A normal one fixes it.
    await reloadOnce('Service worker chưa kiểm soát trang. Hãy tải lại trang bình thường.')
  }
  sessionStorage.removeItem(RELOADED_KEY)
  await setGuard('PLAYGROUND_GUARD', options.baseUrl)

  const registration = await navigator.serviceWorker.getRegistration()
  const release = keepControl(registration, options.onWorkerBlocked)
  return async () => {
    release()
    await setGuard('PLAYGROUND_RELEASE', options.baseUrl)
    await worker.stop()
  }
}
