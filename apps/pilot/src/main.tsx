import { QueryClientProvider } from '@tanstack/react-query'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, NavLink, Route, Routes } from 'react-router'
import { queryClient } from './api.ts'
import { lab } from './lab.ts'
import { LabPanel } from './LabPanel.tsx'
import { syncOwnWorker } from './ownWorker.ts'
import { Overview } from './pages/Overview.tsx'
import { UserDetail } from './pages/UserDetail.tsx'
import { Users } from './pages/Users.tsx'
import './style.css'

const playground = import.meta.env.VITE_PLAYGROUND === '1'
const root = createRoot(document.getElementById('root') as HTMLElement)

try {
  await syncOwnWorker(lab.ownWorker)
  if (import.meta.env.VITE_PLAYGROUND === '1' && !lab.mockOff) {
    const { startPlayground } = await import('@ui-state-playground/core')
    const { config } = await import('./playground.config.ts')
    const { api, ...rest } = config
    await startPlayground({
      ...rest,
      startOff: lab.startOff,
      ...(lab.noApis ? { api: { ...api, endpoints: {} }, scenarios: [] } : { api }),
    })
  }
  root.render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <header>
          <NavLink to="/">Tổng quan</NavLink>
          <NavLink to="/users">Thành viên</NavLink>
        </header>
        <main>
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/users" element={<Users />} />
            <Route path="/users/:id" element={<UserDetail />} />
            <Route path="*" element={<h1>Không tìm thấy trang</h1>} />
          </Routes>
        </main>
      </BrowserRouter>
      <LabPanel playground={playground} />
    </QueryClientProvider>,
  )
} catch (error) {
  // Never fall back to the real API when the mock could not start.
  root.render(
    <>
      <main>
        <p role="alert">Không khởi động được, app test đã dừng. {String(error)}</p>
      </main>
      <LabPanel playground={playground} />
    </>,
  )
}
