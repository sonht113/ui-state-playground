import { createStore } from './store.ts'

export type User = { id: number; name: string }
type UsersState = { status: 'loading' | 'ready' | 'error'; users: User[] }

export const usersStore = createStore<UsersState>({ status: 'loading', users: [] })

let latest = 0

export async function loadUsers(): Promise<User[]> {
  const turn = ++latest
  usersStore.set({ status: 'loading', users: usersStore.get().users })
  try {
    const response = await fetch('/api/users', { cache: 'no-store' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const users = (await response.json()) as User[]
    if (turn === latest) usersStore.set({ status: 'ready', users })
    return users
  } catch (error) {
    if (turn === latest) usersStore.set({ status: 'error', users: [] })
    throw error
  }
}

export async function deleteUser(id: number): Promise<void> {
  const response = await fetch(`/api/users/${id}`, { method: 'DELETE' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  await loadUsers().catch(() => {})
}
