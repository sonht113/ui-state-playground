import { expect, test } from 'vitest'
import { parseOrigins } from './bridge.ts'

test('accepts exact origins', () => {
  expect(parseOrigins('http://localhost:5173, https://test.example')).toEqual(
    new Set(['http://localhost:5173', 'https://test.example']),
  )
})

test.each(['', '*', 'https://*', 'https://test.example/', 'https://test.example/path', 'null'])(
  'rejects %j',
  (value) => {
    expect(() => parseOrigins(value)).toThrow('PLAYGROUND_ORIGINS')
  },
)
