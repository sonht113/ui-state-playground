import { z } from 'zod'

export const Method = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
export type Method = z.infer<typeof Method>

/** Declared by the app. Scenario files may only refer to these by alias. */
export type Endpoint = {
  method: Method
  /** For example `/api/users/:id`. A param matches exactly one path segment. */
  path: `/${string}`
  /** Shown to testers next to the alias, for example `Danh sách thành viên`. */
  label?: string
}
export type Endpoints = Record<string, Endpoint>

const ALIAS = /^[a-z][a-zA-Z0-9]*(\.[a-z][a-zA-Z0-9]*)*$/
const SEGMENT = /^(:[a-zA-Z][a-zA-Z0-9]*|[\w.~-]+)$/

export const pathSegments = (path: string) => path.split('/').slice(1)

export const pathParams = (path: string) =>
  pathSegments(path)
    .filter((segment) => segment.startsWith(':'))
    .map((segment) => segment.slice(1))

/** Throws when the app's endpoint list is invalid or two endpoints match the same requests. */
export function assertEndpoints(endpoints: Endpoints): void {
  const seen = new Map<string, string>()
  for (const [alias, { method, path }] of Object.entries(endpoints)) {
    if (!ALIAS.test(alias)) throw new Error(`Tên endpoint không hợp lệ: ${alias}`)
    const params = pathParams(path)
    if (
      !path.startsWith('/') ||
      !pathSegments(path).every((segment) => SEGMENT.test(segment)) ||
      new Set(params).size !== params.length
    ) {
      throw new Error(`Đường dẫn của ${alias} không hợp lệ: ${path}`)
    }
    const shape = `${method} ${path.replace(/:[^/]+/g, ':')}`
    const other = seen.get(shape)
    if (other) throw new Error(`${alias} và ${other} trùng method và đường dẫn`)
    seen.set(shape, alias)
  }
}
