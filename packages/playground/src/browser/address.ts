import { withoutIds, type Pages } from '../pages.ts'

/** Where the app is, without the query, which may hold what a person typed. */
export function openPath(): string {
  const [route = ''] = location.hash.split('?')
  // The older kind of router keeps the page after the #.
  return route.startsWith('#/') ? `${location.pathname}${route}` : location.pathname
}

/** The page the app shows. A search is still the same page, and so is another row. */
export const openPage = () => withoutIds(openPath())

/** Held down on the way to another window or tab, which is not something done in the app. */
const MODIFIERS = ['Alt', 'AltGraph', 'CapsLock', 'Control', 'Meta', 'Shift']
const isInApp = (event: Event) =>
  !(event.target instanceof Element && event.target.closest('[data-playground]')) &&
  !(event instanceof KeyboardEvent && MODIFIERS.includes(event.key))

/**
 * Tells `pages` when the address changes and when the person does something. `onAppAction` leaves
 * out what is done in the panel. Returns a function that stops it. Browsers without the Navigation
 * API notice a new page at the next click or request.
 */
export function followAddress({ look, act }: Pages, onAppAction: () => void) {
  const stop = new AbortController()
  const { signal } = stop
  // Also what is clicked in the app while it stops the event from getting any further.
  const capture = { signal, capture: true }
  const onAction = (event: Event) => {
    act()
    if (isInApp(event)) onAppAction()
  }
  for (const type of ['pointerdown', 'click', 'keydown'])
    window.addEventListener(type, onAction, capture)
  window.addEventListener('popstate', () => look(true), { signal })
  if ('navigation' in window) {
    window.navigation.addEventListener(
      'currententrychange',
      ({ navigationType }) => look(navigationType === 'traverse'),
      { signal },
    )
  }
  return () => stop.abort()
}
