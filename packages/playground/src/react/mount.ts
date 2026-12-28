import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Panel, type PanelProps, type Side } from './Panel.tsx'
import { STYLES } from './styles.ts'

const HOST_STYLE = {
  all: 'initial',
  position: 'fixed',
  bottom: '12px',
  'z-index': '2147483647',
}

/**
 * The host is only as large as what it shows, so the rest of the app stays clickable.
 * It sits next to <body>, out of reach of the app's layout and of dialogs that hide it.
 */
export function mountPanel(props: Omit<PanelProps, 'onSide'>): () => void {
  const host = document.createElement('div')
  host.dataset.playground = ''
  const setStyle = (name: string, value: string) => host.style.setProperty(name, value, 'important')
  for (const [name, value] of Object.entries(HOST_STYLE)) setStyle(name, value)
  const onSide = (side: Side) => {
    setStyle('left', side === 'left' ? '12px' : 'auto')
    setStyle('right', side === 'right' ? '12px' : 'auto')
  }
  // Typing here must not trigger the app's own keyboard shortcuts.
  for (const type of ['keydown', 'keyup', 'keypress']) {
    host.addEventListener(type, (event) => event.stopPropagation())
  }

  const shadow = host.attachShadow({ mode: 'open' })
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(STYLES)
  shadow.adoptedStyleSheets = [sheet]
  const container = document.createElement('div')
  shadow.append(container)
  document.documentElement.append(host)

  const root = createRoot(container)
  root.render(createElement(Panel, { ...props, onSide }))
  return () => {
    root.unmount()
    host.remove()
  }
}
