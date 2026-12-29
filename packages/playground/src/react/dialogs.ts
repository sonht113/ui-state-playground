const DIALOG = 'dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"]'

/** The app must not take these for a click outside its dialog, or for scrolling behind it. */
const POINTER = ['pointerdown', 'mousedown', 'click', 'touchstart', 'touchmove', 'wheel']
const KEYS = ['keydown', 'keyup', 'keypress']

/**
 * Keeps the panel usable while the app shows a dialog, and the dialog open while the panel is used.
 *
 * Libraries watch the document for focus and clicks outside their dialog, so they are not told
 * about those in the panel. The browser itself blocks everything outside a `showModal()` dialog.
 * There the panel has to move into the dialog, and shows above it as a popover.
 */
export function workWithDialogs(host: HTMLElement): () => void {
  const stop = new AbortController()
  const { signal } = stop
  const root = document.documentElement
  // React Aria leaves elements with this mark alone.
  host.dataset.reactAriaTopLayer = 'true'

  for (const type of [...POINTER, ...KEYS]) {
    host.addEventListener(type, (event) => event.stopPropagation(), { signal })
  }

  // On window and first, because some libraries listen on document before the panel is reached.
  const first = { signal, capture: true }
  addEventListener(
    'focusin',
    (event) => {
      // Nothing in the panel uses this event either.
      if (event.target === host) event.stopImmediatePropagation()
    },
    first,
  )
  addEventListener(
    'focusout',
    (event) => {
      const { target, relatedTarget } = event
      if (relatedTarget !== host || !(target instanceof Element)) return
      // Elsewhere the app still learns that a field was left, for example to check it.
      if (target.closest(DIALOG)) event.stopImmediatePropagation()
    },
    first,
  )
  addEventListener(
    'keydown',
    (event) => {
      if (event.target !== host || event.key !== 'Escape' || event.isComposing) return
      // It closes the panel only. Sent again, but not to the outside. A plain event, because
      // Firefox lets every KeyboardEvent out of the panel.
      event.stopImmediatePropagation()
      event.preventDefault()
      const again = Object.assign(new Event('keydown', { bubbles: true }), { key: event.key })
      event.composedPath()[0]?.dispatchEvent(again)
    },
    first,
  )

  let modals: Element[] = []
  function place() {
    const open = [...document.querySelectorAll('dialog:modal')]
    // In the order they were opened. The last one is on top, and only that one can be used.
    modals = [
      ...modals.filter((item) => open.includes(item)),
      ...open.filter((item) => !modals.includes(item)),
    ]
    const parent = modals.at(-1) ?? root
    if (host.parentNode === parent) return
    host.popover = null
    // Moving keeps focus and scroll positions, but not every browser has it.
    if (host.isConnected && 'moveBefore' in parent) parent.moveBefore(host, null)
    else parent.append(host)
    if (parent === root) return
    // Above the dialog, whatever its overflow and transform are. The last one shown is on top.
    host.popover = 'manual'
    host.showPopover()
  }
  const observer = new MutationObserver(place)
  // `open` changes with showModal and close. A dialog may also be removed while it is open.
  observer.observe(root, { subtree: true, childList: true, attributeFilter: ['open'] })
  place()

  return () => {
    stop.abort()
    observer.disconnect()
  }
}
