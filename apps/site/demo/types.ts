export type Status = 'new' | 'shipping' | 'done' | 'cancelled'

export type Line = { productId: number; name: string; price: number; quantity: number }

export type Order = {
  id: number
  customer: string
  phone: string
  lines: Line[]
  discount: number
  total: number
  status: Status
  note: string
  createdAt: string
  history: { at: string; what: string; by: string }[]
}
export type OrderPage = {
  items: Order[]
  total: number
  size: number
  counts: Record<Status | 'all', number>
}
export type OrderChange = { status?: Status; reason?: string; note?: string }
export type OrderInput = {
  customerId: number
  lines: { productId: number; quantity: number }[]
  coupon?: string
}

export type Kind =
  'keyboard' | 'mouse' | 'screen' | 'headphones' | 'lamp' | 'stand' | 'speaker' | 'hub' | 'mat'

export type Product = {
  id: number
  sku: string
  name: string
  kind: Kind
  price: number
  stock: number
}

export type Customer = {
  id: number
  name: string
  email: string
  phone: string
  avatar: string | null
  orders: number
  spent: number
}
export type CustomerPage = { items: Customer[]; total: number; nextCursor: number | null }

export type Sales = {
  days: { date: string; total: number; orders: number }[]
  total: number
  /** The same number of days before these. */
  before: number
  orders: number
  cancelled: number
}

export type Coupon = { id: string; percent: number }

export type Me = { name: string; title: string; canEdit: boolean }

/** From here down it is time to order more. */
export const LOW_STOCK = 5
