import { useSyncExternalStore } from 'react'

export type Order = {
  id: number
  customer: string
  item: string
  total: number
  paid: boolean
}
type State = { status: 'loading' } | { status: 'error'; code: number } | { status: 'ready' }

let state: State & { orders: Order[] } = { status: 'loading', orders: [] }
const listeners = new Set<() => void>()
const set = (next: State, orders: Order[] = []) => {
  state = { ...next, orders }
  for (const listener of listeners) listener()
}

export async function loadOrders() {
  set({ status: 'loading' })
  // Rejects when the scenario was changed while this waited. The next load takes over then.
  const response = await fetch('/api/orders')
  if (response.ok) set({ status: 'ready' }, (await response.json()) as Order[])
  else set({ status: 'error', code: response.status })
}

/** Returns the status of a failed request, or null. */
export async function cancelOrder(id: number) {
  const response = await fetch(`/api/orders/${id}`, { method: 'DELETE' })
  if (!response.ok) return response.status
  await loadOrders()
  return null
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useOrders = () => useSyncExternalStore(subscribe, () => state)
