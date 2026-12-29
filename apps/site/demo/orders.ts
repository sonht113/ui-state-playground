import { useSyncExternalStore } from 'react'

export type Order = {
  id: number
  customer: string
  item: string
  total: number
  paid: boolean
}
/** Instead of a status, when no answer came. */
export const OFFLINE = 0
type State = { status: 'loading' } | { status: 'error'; code: number } | { status: 'ready' }

let state: State & { orders: Order[] } = { status: 'loading', orders: [] }
const listeners = new Set<() => void>()
const set = (next: State, orders: Order[] = []) => {
  state = { ...next, orders }
  for (const listener of listeners) listener()
}

let latest = 0

export async function loadOrders() {
  const turn = ++latest
  set({ status: 'loading' })
  const response = await fetch('/api/orders').catch(() => null)
  // Also fails when the scenario was changed while this waited. The next load takes over then.
  if (turn !== latest) return
  if (!response) return set({ status: 'error', code: OFFLINE })
  if (response.ok) set({ status: 'ready' }, (await response.json()) as Order[])
  else set({ status: 'error', code: response.status })
}

/** Returns the status of a failed request, or null. */
export async function cancelOrder(id: number) {
  const turn = latest
  const response = await fetch(`/api/orders/${id}`, { method: 'DELETE' }).catch(() => null)
  if (turn !== latest) return null
  if (!response) return OFFLINE
  if (!response.ok) return response.status
  await loadOrders()
  return null
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useOrders = () => useSyncExternalStore(subscribe, () => state)
