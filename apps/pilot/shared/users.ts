export type Role = 'owner' | 'admin' | 'member'
export type User = {
  id: number
  name: string
  role: Role
  email: string
  active: boolean
  avatar: string | null
  /** ISO time. */
  joinedAt: string
}
/** What the form sends. The server fills in the rest. */
export type UserInput = Pick<User, 'name' | 'email' | 'role'>
export type UserPage = { items: User[]; total: number }

export const newUser = (input: UserInput) => ({
  active: true,
  avatar: null,
  joinedAt: new Date().toISOString(),
  ...input,
})

export const PAGE_SIZE = 10

export function pageOfUsers(users: User[], params: URLSearchParams): UserPage {
  const q = (params.get('q') ?? '').trim().toLowerCase()
  const role = params.get('role')
  const page = Math.max(1, Number(params.get('page')) || 1)
  const found = users.filter(
    (user) => (!q || user.name.toLowerCase().includes(q)) && (!role || user.role === role),
  )
  return { items: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: found.length }
}
