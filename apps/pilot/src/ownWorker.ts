const URL_PATH = '/pilot-sw.js'

export async function syncOwnWorker(enabled: boolean) {
  if (enabled) {
    await navigator.serviceWorker.register(URL_PATH)
    return
  }
  for (const registration of await navigator.serviceWorker.getRegistrations()) {
    if (registration.active?.scriptURL.endsWith(URL_PATH)) await registration.unregister()
  }
}
