import { expect, test } from 'vitest'
import { ServerMessage, TabMessage } from './index.ts'

const requestId = '6f1f0d3e-8c1b-4b7e-9d53-0c7a4d1b2e3f'

test('accepts a scenario id', () => {
  const message = { type: 'propose', requestId, preset: 'empty' }
  expect(ServerMessage.parse(message)).toEqual(message)
})

test.each([
  { type: 'propose', requestId, preset: 'https://evil.example' },
  { type: 'propose', requestId: '1', preset: 'empty' },
  { type: 'propose', requestId, preset: 'empty', url: '/api/users' },
])('rejects server message %j', (message) => {
  expect(ServerMessage.safeParse(message).success).toBe(false)
})

test('rejects row data in a state reply', () => {
  const state = { preset: 'normal', rows: { users: 2 }, proposal: null, users: [{ id: 7 }] }
  expect(TabMessage.safeParse({ type: 'state', requestId, state }).success).toBe(false)
})
