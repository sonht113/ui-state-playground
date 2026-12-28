import { createRoot } from 'react-dom/client'
import { App } from './App'

const root = createRoot(document.getElementById('root') as HTMLElement)

try {
  // Compare with '1' right here, so a normal build drops Playground completely.
  if (import.meta.env.VITE_PLAYGROUND === '1') {
    const { startPlayground } = await import('@ui-state-playground/core')
    const { config } = await import('./playground.config')
    // Wait for it: the app must not call the API before the mock is ready.
    await startPlayground(config)
  }
  root.render(<App />)
} catch (error) {
  // Never fall back to the real API when the mock could not start.
  root.render(<p role="alert">Không khởi động được Playground, app đã dừng. {String(error)}</p>)
}
