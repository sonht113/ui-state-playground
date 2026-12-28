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
try {
  await startPlayground(config)
  root.render(<App />)
} catch (error) {
  root.render(
    <p role="alert" className="notice bad">
      Demo không chạy được trong trình duyệt này. {error instanceof Error && error.message}
    </p>,
  )
}
