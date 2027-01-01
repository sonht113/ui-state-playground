import { QueryClientProvider } from '@tanstack/react-query'
import { startPlayground } from '@ui-state-playground/core'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import { queryClient } from './api.ts'
import { App } from './App.tsx'
import { config } from './playground/config.ts'
import './style.css'

const root = createRoot(document.getElementById('root') as HTMLElement)
// The panel is what this page is about, so it starts open where there is room beside the app.
if (innerWidth > 860 && !sessionStorage.getItem('playground:open')) {
  sessionStorage.setItem('playground:open', '1')
}
// The router leaves it out on the first page, which the panel and the test cases tell apart by it.
if (!location.hash) history.replaceState(null, '', '#/')

/** The site around the demo has its own light and dark switch. By itself the panel follows the system. */
function followSite(host: HTMLElement) {
  const site = frameElement?.ownerDocument.documentElement
  if (!site || !host.shadowRoot) return
  const sheet = new CSSStyleSheet()
  sheet.replaceSync('.launcher, .panel { color-scheme: inherit; }')
  host.shadowRoot.adoptedStyleSheets.push(sheet)
  const paint = () => {
    const scheme = site.classList.contains('dark') ? 'dark' : 'light'
    document.documentElement.dataset.theme = scheme
    host.style.setProperty('color-scheme', scheme, 'important')
  }
  new MutationObserver(paint).observe(site, { attributeFilter: ['class'] })
  paint()
}

/** The panel lies over an app. This page shows both, so the app moves aside where that is possible. */
function makeRoom(host: HTMLElement) {
  const measure = () => {
    const panel = host.shadowRoot?.querySelector<HTMLElement>('.panel')
    const width = panel && innerWidth > 860 ? panel.offsetWidth + 12 : 0
    const isLeft = host.style.left !== 'auto'
    const { style } = document.documentElement
    style.setProperty('--room-left', `${isLeft ? width : 0}px`)
    style.setProperty('--room-right', `${isLeft ? 0 : width}px`)
  }
  // It is as large as what it shows, so this also tells when the panel opens and closes.
  new ResizeObserver(measure).observe(host)
  new MutationObserver(measure).observe(host, { attributeFilter: ['style'] })
  addEventListener('resize', measure)
}

try {
  await startPlayground(config)
  const host = document.querySelector<HTMLElement>('[data-playground]')
  if (host) {
    followSite(host)
    makeRoom(host)
  }
  root.render(
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <App />
      </HashRouter>
    </QueryClientProvider>,
  )
} catch (error) {
  root.render(
    <p role="alert" className="notice">
      Demo không chạy được trong trình duyệt này. {error instanceof Error && error.message}
    </p>,
  )
}
