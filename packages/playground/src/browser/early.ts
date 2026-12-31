/**
 * Tells when the app sent API requests before the mock started, for example because importing its
 * router already loads data. They reached the real server, and the app looks fine all the same.
 * Returns a function that stops looking.
 */
export function watchEarlyRequests(baseUrl: string, startedAt: number, onFound: () => void) {
  // A request is only reported once it has ended, which may be after the mock has started.
  const observer = new PerformanceObserver((list) => {
    const isEarly = ({ name, startTime }: PerformanceEntry) =>
      startTime < startedAt && name.startsWith(baseUrl)
    if (!list.getEntries().some(isEarly)) return
    observer.disconnect()
    onFound()
  })
  observer.observe({ type: 'resource', buffered: true })
  return () => observer.disconnect()
}
