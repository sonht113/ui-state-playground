/** The address inside the app: without the path it is served under, or what is before a #. */
const routeOf = (page: string, base: string) => {
  const hash = page.indexOf('#')
  if (hash >= 0) return page.slice(hash + 1) || '/'
  // The start page may come without the slash at the end.
  return `${page}/`.startsWith(base) ? `/${page.slice(base.length)}` : page
}

/** People write `/users` also when the app is served as `/admin/users` or `/#/users`. */
export const isSamePage = (a: string, b: string, base: string) =>
  !!a && !!b && routeOf(a, base) === routeOf(b, base)

/** Where to go for the page of a test case. Undefined when that takes an id. */
export function addressOf(page: string, base: string, current: string): string | undefined {
  if (!page || /\/:/.test(page)) return undefined
  if (page.includes('#')) return page
  const hash = current.indexOf('#')
  const route = routeOf(page, base)
  return hash >= 0 ? `${current.slice(0, hash + 1)}${route}` : `${base}${route.slice(1)}`
}
