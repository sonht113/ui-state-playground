import { QueryClient, useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useSyncExternalStore } from 'react'
import type { Me } from './types.ts'

/** Instead of a status, when no answer came. */
export const OFFLINE = 0

export class ApiError extends Error {
  status: number
  /** What the server says about it. */
  details: Record<string, unknown>
  constructor(status: number, details: Record<string, unknown> = {}) {
    super(`HTTP ${status}`)
    this.status = status
    this.details = details
  }
}

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: ApiError
  }
}

type Options = { method?: 'POST' | 'PATCH' | 'DELETE'; input?: unknown; signal?: AbortSignal }

export async function call<T>(path: string, { method, input, signal }: Options = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    signal,
    ...(input !== undefined && {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  }).catch((reason: unknown) => {
    throw signal?.aborted ? reason : new ApiError(OFFLINE)
  })
  const body = response.status === 204 ? undefined : await response.json().catch(() => undefined)
  if (!response.ok) throw new ApiError(response.status, body)
  return body as T
}

export const queryClient = new QueryClient({
  // Errors are for the person to see. A real app may well try again by itself first.
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
})

export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: ({ signal }) => call<Me>('/me', { signal }),
    staleTime: Infinity,
  })

/** Counts the scenarios that were started. */
let run = 0
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const currentRun = () => run
export const useRun = () => useSyncExternalStore(subscribe, currentRun)

/** Loads everything again. What the person typed stays, and so does whoever is logged in. */
export function refresh() {
  run++
  for (const listener of listeners) listener()
  return Promise.all([
    queryClient.resetQueries(
      { predicate: ({ queryKey }) => queryKey[0] !== 'me' },
      { throwOnError: true },
    ),
    queryClient.refetchQueries({ queryKey: ['me'] }, { throwOnError: true }),
  ])
}

/** Sends a change. What failed is forgotten once another scenario starts. */
export function useSave<Input, Output>(
  send: (input: Input) => Promise<Output>,
  onSaved?: (output: Output, input: Input) => unknown,
) {
  const mutation = useMutation({ mutationFn: send, onSuccess: onSaved })
  const { reset } = mutation
  const started = useRun()
  useEffect(() => reset(), [started, reset])
  return mutation
}

/** Lists that show what was changed. */
export const reload = (...names: string[]) =>
  Promise.all(names.map((name) => queryClient.invalidateQueries({ queryKey: [name] })))
