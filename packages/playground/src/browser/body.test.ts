import { expect, test } from 'vitest'
import { readBody } from './body.ts'

const send = (body: BodyInit | null, type?: string) =>
  readBody(
    new Request('https://app.test/api/users', {
      method: 'POST',
      body,
      headers: type ? { 'content-type': type } : {},
    }),
  )

test('reads JSON, also when the app forgot to say so', async () => {
  expect(await send('{"name":"An"}', 'application/json')).toEqual({ name: 'An' })
  expect(await send('{"name":"An"}')).toEqual({ name: 'An' })
})

test('reads forms and leaves files out', async () => {
  expect(await send(new URLSearchParams({ name: 'An' }))).toEqual({ name: 'An' })
  const form = new FormData()
  form.set('name', 'An')
  form.set('avatar', new Blob(['x']), 'a.png')
  expect(await send(form)).toEqual({ name: 'An' })
})

test('gives nothing for what it cannot read', async () => {
  expect(await send('name=An', 'text/plain')).toBeUndefined()
  expect(await send(null)).toBeUndefined()
})
