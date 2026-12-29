import { QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'
import type { User, UserInput, UserPage } from '../shared/users.ts'
import { lab } from './lab.ts'

export class HttpError extends Error {
  status: number
  constructor(status: number) {
    super(`HTTP ${status}`)
    this.status = status
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init)
  if (!response.ok) throw new HttpError(response.status)
  return response.status === 204 ? (undefined as T) : response.json()
}

export const USERS_LIST = ['users', 'list']

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retryDelay: 300,
      retry: (count, error) => count < 2 && !(error instanceof HttpError && error.status < 500),
    },
  },
})

/** Adds a user, or changes the one with this id. */
export function useSaveUser(id?: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: UserInput) =>
      request<User>(id === undefined ? '/api/users' : `/api/users/${id}`, {
        method: id === undefined ? 'POST' : 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
    onSuccess: () => client.invalidateQueries(),
  })
}

export function useDeleteUser() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id }: { id: number; name: string }) =>
      request<void>(`/api/users/${id}`, { method: 'DELETE' }),
    retry: lab.retryDelete ? 1 : 0,
    retryDelay: 300,
    onMutate: async ({ id }) => {
      await client.cancelQueries({ queryKey: USERS_LIST })
      const before = client.getQueriesData<UserPage>({ queryKey: USERS_LIST })
      client.setQueriesData<UserPage>({ queryKey: USERS_LIST }, (page) => {
        if (!page?.items.some((user) => user.id === id)) return page
        return { items: page.items.filter((user) => user.id !== id), total: page.total - 1 }
      })
      return { before }
    },
    onError: (_error, _user, context) => {
      if (lab.brokenDelete) return
      for (const [key, page] of context?.before ?? []) client.setQueryData(key, page)
    },
    onSuccess: () => client.invalidateQueries(),
  })
}
