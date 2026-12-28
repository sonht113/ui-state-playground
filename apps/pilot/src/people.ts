import type { Person } from '@ui-state-playground/core'
import type { User } from '../shared/users.ts'

/** Turns a made-up person into a user of this app. */
export const toUser = ({ id, name, email, avatar, createdAt }: Person): User => ({
  id,
  name,
  role: id === 1 ? 'owner' : id % 6 === 0 ? 'admin' : 'member',
  email,
  active: id % 5 !== 0,
  avatar,
  joinedAt: createdAt,
})
