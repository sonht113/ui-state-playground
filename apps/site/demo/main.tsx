import { startPlayground } from '@ui-state-playground/core'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { config } from './config.ts'
import './style.css'

const root = createRoot(document.getElementById('root') as HTMLElement)
// The panel is what this page is about, so it starts open where there is room beside the app.
if (innerWidth > 860 && !sessionStorage.getItem('playground:open')) {
  sessionStorage.setItem('playground:open', '1')
}

/** The site around the demo has its own light and dark switch. By itself the panel follows the system. */
function followSite() {
  const site = frameElement?.ownerDocument.documentElement
  const host = document.querySelector<HTMLElement>('[data-playground]')
  if (!site || !host?.shadowRoot) return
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

try {
  await startPlayground(config)
  followSite()
  root.render(<App />)
} catch (error) {
  root.render(
    <p role="alert" className="notice bad">
      Demo không chạy được trong trình duyệt này. {error instanceof Error && error.message}
    </p>,
  )
}
