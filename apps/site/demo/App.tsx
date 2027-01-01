import { useEffect } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import { call, queryClient, useMe, useSave } from './api.ts'
import { Icon } from './Icon.tsx'
import { Customers } from './pages/Customers.tsx'
import { NewOrder } from './pages/NewOrder.tsx'
import { OrderDetail } from './pages/OrderDetail.tsx'
import { Orders } from './pages/Orders.tsx'
import { Overview } from './pages/Overview.tsx'
import { Products } from './pages/Products.tsx'
import type { Me } from './types.ts'
import { Avatar, Blank, Failure, Loading, Problem, Toast } from './ui.tsx'

const PAGES = [
  { to: '/', icon: 'home', name: 'Tổng quan' },
  { to: '/orders', icon: 'orders', name: 'Đơn hàng' },
  { to: '/products', icon: 'products', name: 'Sản phẩm' },
  { to: '/customers', icon: 'customers', name: 'Khách hàng' },
] as const

const Brand = () => (
  <span className="brand">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 5v13h13M12 12h.01" />
    </svg>
    Góc Máy
  </span>
)

export function App() {
  const { data: me, error, refetch } = useMe()
  // Also when the person was logged in until now.
  if (error?.status === 401) return <Login />
  if (me) return <Shell me={me} />
  return (
    <main className="alone">
      {error ? (
        <Failure what="thông tin đăng nhập" error={error} onRetry={refetch} />
      ) : (
        <Loading what="app" lines={2} />
      )}
    </main>
  )
}

function Shell({ me }: { me: Me }) {
  const { pathname } = useLocation()
  useEffect(() => {
    scrollTo(0, 0)
    // The site shows the address above its frame.
    frameElement?.dispatchEvent(new CustomEvent('page', { detail: pathname }))
  }, [pathname])

  return (
    <div className="shell">
      <header>
        <Brand />
        <nav aria-label="Menu chính">
          {PAGES.map(({ to, icon, name }) => (
            <NavLink key={to} to={to} end={to === '/'}>
              <Icon name={icon} />
              {name}
            </NavLink>
          ))}
        </nav>
        <p className="me">
          <Avatar name={me.name} />
          <span>
            <b>{me.name}</b>
            <small>{me.title}</small>
          </span>
        </p>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/orders" element={<Orders canEdit={me.canEdit} />} />
          <Route path="/orders/new" element={<NewOrder />} />
          <Route path="/orders/:id" element={<OrderDetail canEdit={me.canEdit} />} />
          <Route path="/products" element={<Products canEdit={me.canEdit} />} />
          <Route path="/customers" element={<Customers />} />
          <Route
            path="*"
            element={
              <Blank title="Không có trang này">
                <Link to="/">Về Tổng quan</Link>
              </Blank>
            }
          />
        </Routes>
      </main>
      <Toast />
    </div>
  )
}

function Login() {
  const login = useSave(
    () => call('/auth/login', { method: 'POST', input: { email: 'ha.my@test.example' } }),
    () => queryClient.refetchQueries({ queryKey: ['me'] }),
  )
  return (
    <main className="alone">
      <form
        className="card login"
        onSubmit={(event) => {
          event.preventDefault()
          login.mutate()
        }}
      >
        <Brand />
        <h1>Phiên đăng nhập đã hết</h1>
        <p className="muted">Đăng nhập lại để làm tiếp.</p>
        <label>
          Email
          <input type="email" name="email" defaultValue="ha.my@test.example" required />
        </label>
        <label>
          Mật khẩu
          <input type="password" name="password" defaultValue="mat-khau-demo" required />
        </label>
        <Problem what="đăng nhập" error={login.error} />
        <button type="submit" className="main" disabled={login.isPending}>
          {login.isPending ? 'Đang đăng nhập…' : 'Đăng nhập lại'}
        </button>
      </form>
    </main>
  )
}
