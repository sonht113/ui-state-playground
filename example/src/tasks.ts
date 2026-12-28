import { useSyncExternalStore } from 'react'

export type Task = { id: number; title: string }
type State = { status: 'loading' | 'error' } | { status: 'ready'; tasks: Task[] }

let state: State = { status: 'loading' }
const listeners = new Set<() => void>()
const set = (next: State) => {
  state = next
  for (const listener of listeners) listener()
}

export async function loadTasks() {
  set({ status: 'loading' })
  try {
    const response = await fetch('/api/tasks')
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    set({ status: 'ready', tasks: (await response.json()) as Task[] })
  } catch {
    set({ status: 'error' })
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useTasks = () => useSyncExternalStore(subscribe, () => state)
