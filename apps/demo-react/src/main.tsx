import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { TestServerStatus } from './TestServerStatus.tsx'

const root = createRoot(document.getElementById('root') as HTMLElement)

if (import.meta.env.VITE_PLAYGROUND === '1') {
  // `?real` keeps the mock off, to prove that the test server does count requests.
  const real = new URLSearchParams(location.search).has('real')
  try {
    if (!real) {
      const { startPlayground } = await import('@ui-state-playground/core')
      const { config } = await import('./playground.config.ts')
      await startPlayground(config)
    }
    root.render(
      <>
        <App />
        <TestServerStatus mocked={!real} />
      </>,
    )
  } catch (error) {
    // Never fall back to the real API when the mock could not start.
    root.render(<p role="alert">Không khởi động được mock, app test đã dừng. {String(error)}</p>)
  }
} else {
  root.render(<App />)
}
