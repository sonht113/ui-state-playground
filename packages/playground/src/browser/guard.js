// Runs inside the mock worker, right before the unchanged code of MSW.
//
// MSW lets a request through when the page that sent it is closed or reloading. This remembers
// which pages are mocked, and refuses to send their API requests, also after they are gone.
// Pages that run without the mock share this worker and are left alone.

const GUARD_CACHE = `playground:guarded:${self.registration.scope}`
const GUARD_KEY = '/__playground__/guarded'
/** Closed pages to remember. Their last requests arrive within moments. */
const GUARD_KEEP = 50

/** Client id to the address whose requests must stay here. Oldest first. */
const guardedPages = new Map()
/** The page behind each request, also behind the copy that MSW sends on. */
const guardSenders = new WeakMap()
let guardReady = false
// The browser may stop this worker at any time, which clears everything above.
const guardRestored = restoreGuard()
  .catch(() => {})
  .finally(() => {
    guardReady = true
  })

async function restoreGuard() {
  const stored = await (await caches.open(GUARD_CACHE)).match(GUARD_KEY)
  for (const [id, baseUrl] of (await stored?.json()) ?? []) guardedPages.set(id, baseUrl)
}

async function storeGuard() {
  const open = new Set((await self.clients.matchAll()).map(({ id }) => id))
  const closed = [...guardedPages.keys()].filter((id) => !open.has(id))
  for (const id of closed.slice(0, -GUARD_KEEP)) guardedPages.delete(id)
  const cache = await caches.open(GUARD_CACHE)
  await cache.put(GUARD_KEY, new Response(JSON.stringify([...guardedPages])))
}

const isGuarded = (clientId, url) => {
  const baseUrl = guardedPages.get(clientId)
  return baseUrl !== undefined && url.startsWith(baseUrl)
}

addEventListener('message', (event) => {
  const { type, baseUrl } = event.data ?? {}
  if (type !== 'PLAYGROUND_GUARD' && type !== 'PLAYGROUND_RELEASE') return
  const change = async () => {
    await guardRestored
    if (type === 'PLAYGROUND_GUARD') guardedPages.set(event.source.id, baseUrl)
    else guardedPages.delete(event.source.id)
    // Without storage the guard still works until the worker is stopped.
    await storeGuard().catch(() => {})
    event.ports[0].postMessage('done')
  }
  event.waitUntil(change())
})

addEventListener('fetch', ({ request, clientId }) => {
  const clone = request.clone.bind(request)
  guardSenders.set(request, clientId)
  request.clone = () => {
    const copy = clone()
    guardSenders.set(copy, clientId)
    return copy
  }
})

const guardNetwork = self.fetch.bind(self)
self.fetch = async (input, init) => {
  const clientId = guardSenders.get(input)
  if (clientId) {
    await guardRestored
    if (isGuarded(clientId, input.url)) throw new TypeError('Playground: page is closed')
  }
  return guardNetwork(input, init)
}

/** Added after MSW's own listener, for requests that it leaves to the browser. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- used by the line that plugin.ts puts last.
function guardUnanswered(event) {
  if (guardReady && !isGuarded(event.clientId, event.request.url)) return
  try {
    event.respondWith(self.fetch(event.request))
  } catch {
    // MSW has answered.
  }
}
