import { expect, test } from 'vitest'
import { pilotApi } from '../../../../tests/support/openapi.ts'
import { NORMAL, type AppConfig } from '../config.ts'
import { createSession } from '../session.ts'
import { withSpecs } from './defaults.ts'
import { readOpenApi } from './openapi.ts'

const read = (file: unknown, prefix = '/api/') => {
  const result = readOpenApi(file, prefix)
  if (!result.ok) throw new Error(result.message)
  return result.spec
}
const appWith = (specs: ReturnType<typeof read>[], own: Partial<AppConfig> = {}) => {
  const { config, defaults } = withSpecs(
    {
      api: { prefix: '/api/', endpoints: {} },
      scenarios: [NORMAL],
      refresh: async () => {},
      ...own,
    },
    specs,
  )
  return createSession(config, 'http://app.test', {}, defaults)
}

const json = (schema: object) => ({ content: { 'application/json': { schema } } })
const fileWith = (paths: object, schemas: object = {}) => ({
  openapi: '3.1.0',
  info: { title: 'X', version: '1' },
  paths,
  components: { schemas },
})

async function call(
  session: ReturnType<typeof appWith>,
  method: string,
  url: string,
  body?: unknown,
) {
  const signal = new AbortController().signal
  const answer = await session.handle({
    method,
    url: `http://app.test${url}`,
    signal,
    readBody: async () => body,
  })
  return answer as { status: number; body: unknown }
}

test('names the APIs and says what they answer', () => {
  const { name, version, apis } = read(pilotApi())
  expect({ name, version }).toEqual({ name: 'Pilot API', version: '1.0' })
  expect([...apis].map(([shape, { label, shows }]) => [shape, label, shows])).toEqual([
    ['GET /api/users', 'Danh sách người dùng', 'rows'],
    ['POST /api/users', 'Tạo người dùng', 'row'],
    ['GET /api/users/:id', 'Xem người dùng', 'row'],
    ['PATCH /api/users/:id', 'Đổi người dùng', 'row'],
    ['DELETE /api/users/:id', 'Bỏ người dùng', 'none'],
    ['GET /api/stats/total', 'Tổng số', 'body'],
  ])
  expect(apis.get('GET /api/users')?.answers).toBe(
    'danh sách, mỗi dòng: { id, name, role (owner | admin | member), email, active, avatar, joinedAt }',
  )
})

test('an app without anything declared works from the file alone', async () => {
  const session = appWith([read(pilotApi())])
  expect(Object.keys(session.endpoints)).toEqual([
    'users.delete',
    'stats.total',
    'users.list',
    'users.detail',
    'users.update',
    'users.create',
  ])
  type Page = { items: { id: number; email: string }[]; total: number }
  const first = (await call(session, 'GET', '/api/users')).body as Page
  expect(first.total).toBe(25)
  // The file says how many a page has.
  expect(first.items).toHaveLength(10)
  const last = (await call(session, 'GET', '/api/users?page=3')).body as Page
  expect(last.items).toHaveLength(5)
  const [user] = first.items
  if (!user) throw new Error('no rows')
  const found = (await call(session, 'GET', `/api/users?email=${user.email}`)).body as Page
  expect(found.items).toContainEqual(user)
  expect((await call(session, 'GET', `/api/users/${user.id}`)).body).toEqual(user)

  // What is changed shows in the list.
  await call(session, 'PATCH', `/api/users/${user.id}`, { name: 'Tên mới' })
  await call(session, 'POST', '/api/users', { name: 'Người mới' })
  const after = (await call(session, 'GET', '/api/users?limit=50')).body as Page
  expect(after.total).toBe(26)
  expect(after.items).toContainEqual({ ...user, name: 'Tên mới' })
  expect(after.items).toContainEqual(expect.objectContaining({ name: 'Người mới', role: 'owner' }))
})

test('a scenario about one page leaves the other pages to the file', async () => {
  const failing = {
    endpoint: 'users.list',
    query: { page: '2' },
    responses: [{ status: 500 }],
    afterLast: 'repeatLast',
  }
  const session = appWith([read(pilotApi())], { scenarios: [{ ...NORMAL, rules: [failing] }] })
  const statuses = []
  for (const page of [1, 2, 3]) {
    statuses.push((await call(session, 'GET', `/api/users?page=${page}`)).status)
  }
  expect(statuses).toEqual([200, 500, 200])
})

test('gives the same data every time', () => {
  const [a, b] = [read(pilotApi()), read(pilotApi())]
  expect(a.rowAt('/api/users', 7)).toEqual(b.rowAt('/api/users', 7))
})

test('what the code declares wins, and the later file wins over the earlier one', () => {
  const older = read(pilotApi())
  const newer = read({
    ...pilotApi('2.0'),
    paths: { '/api/stats/total': { get: { summary: 'Mới', responses: { 204: {} } } } },
  })
  const session = appWith([older, newer], {
    api: {
      prefix: '/api/',
      endpoints: { 'people.all': { method: 'GET', path: '/api/users', label: 'Của dev' } },
    },
    scenarios: [
      {
        ...NORMAL,
        fixtures: { people: [{ id: 1, name: 'Của dev' }] },
        rules: [
          {
            endpoint: 'people.all',
            responses: [{ status: 200, fixture: 'people' }],
            afterLast: 'repeatLast',
          },
        ],
      },
    ],
  })
  expect(session.endpoints['people.all']?.label).toBe('Của dev')
  expect(session.endpoints).not.toHaveProperty('users.list')
  expect(session.endpoints['stats.total']?.label).toBe('Mới')
  const whole = session.complete(session.presets[0])
  // The other APIs of the file change the rows that the app already has.
  expect(whole.fixtures).toEqual({ people: [{ id: 1, name: 'Của dev' }] })
  expect(whole.rules.find(({ endpoint }) => endpoint === 'users.create')).toMatchObject({
    responses: [{ add: { fixture: 'people' } }],
  })
})

test.each([
  [
    'data and meta',
    {
      type: 'object',
      properties: {
        data: { type: 'array', items: { $ref: '#/components/schemas/Item' } },
        meta: { type: 'object', properties: { total: { type: 'integer' } } },
      },
    },
    (body: unknown) => (body as { data: unknown[]; meta: { total: number } }).meta.total,
    25,
  ],
  [
    'a plain list',
    { type: 'array', items: { $ref: '#/components/schemas/Item' } },
    (body: unknown) => (body as unknown[]).length,
    5,
  ],
  [
    'allOf around a list',
    {
      allOf: [
        { type: 'object', properties: { totalCount: { type: 'integer' } } },
        {
          type: 'object',
          properties: { items: { type: 'array', items: { $ref: '#/components/schemas/Item' } } },
        },
      ],
    },
    (body: unknown) => (body as { totalCount: number }).totalCount,
    25,
  ],
])('finds the rows in %s', async (_, schema, totalOf, size) => {
  const file = fileWith(
    { '/api/items': { get: { responses: { 200: json(schema) } } } },
    { Item: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } } },
  )
  const session = appWith([read(file)])
  expect(session.complete(NORMAL).fixtures.items).toHaveLength(size)
  expect(totalOf((await call(session, 'GET', '/api/items')).body)).toBe(size)
})

const text = { type: 'string' }
const number = { type: 'integer' }
const listOf = (properties: object, more: object = {}) => ({
  type: 'array',
  items: { type: 'object', properties },
  ...more,
})
test.each([
  ['comes whole', {}, listOf({ id: number }), 5],
  [
    'has pages',
    { parameters: [{ name: 'page', in: 'query' }] },
    listOf({ id: number }, { maxItems: 10 }),
    25,
  ],
  ['says how many it has at most', {}, listOf({ id: number }, { maxItems: 3 }), 3],
  ['says how many it has at least', {}, listOf({ id: number }, { minItems: 12 }), 12],
  [
    'counts something for each role',
    {},
    listOf({ role: { ...text, enum: ['owner', 'admin', 'member'] }, count: number }),
    3,
  ],
  ['has a state and an id', {}, listOf({ id: number, state: { ...text, enum: ['a', 'b'] } }), 5],
])('a list that %s has a fitting size', async (_, about, schema, size) => {
  const file = fileWith({ '/api/things': { get: { ...about, responses: { 200: json(schema) } } } })
  const rows = (await call(appWith([read(file)]), 'GET', '/api/things')).body as object[]
  expect(rows).toHaveLength(size)
})

test.each([
  ['cursor', 'nextCursor', { type: ['string', 'null'] }, '10'],
  ['cursor', 'next_cursor', number, 10],
  ['pageToken', 'nextPageToken', text, '10'],
  ['page', 'nextPage', number, 2],
])('an endless list that asks for %s by %s reaches its end', async (param, next, type, second) => {
  const page = {
    type: 'object',
    properties: { items: listOf({ id: number }), [next]: type, hasMore: { type: 'boolean' } },
  }
  const file = fileWith({
    '/api/things': {
      get: { parameters: [{ name: param, in: 'query' }], responses: { 200: json(page) } },
    },
  })
  const session = appWith([read(file)])
  const seen: number[] = []
  const nexts: unknown[] = []
  let query = ''
  do {
    const { body } = await call(session, 'GET', `/api/things${query}`)
    const {
      items,
      hasMore,
      [next]: at,
    } = body as { items: { id: number }[]; hasMore: boolean } & {
      [name: string]: unknown
    }
    seen.push(...items.map(({ id }) => id))
    nexts.push(at)
    expect(hasMore).toBe(at !== null)
    query = `?${param}=${String(at)}`
  } while (nexts.at(-1) !== null && nexts.length < 9)
  expect(seen).toEqual(Array.from({ length: 25 }, (_, index) => index + 1))
  expect(nexts).toHaveLength(3)
  expect(nexts[0]).toBe(second)
})

test('what a row mentions is in the list of those things', () => {
  const team = { id: { ...text, format: 'uuid' }, name: text }
  const { rowAt, sizeOf } = read(
    fileWith({
      '/api/teams': { get: { responses: { 200: json(listOf(team)) } } },
      '/api/users': {
        get: {
          parameters: [{ name: 'page', in: 'query' }],
          responses: {
            200: json(
              listOf({ id: number, teamId: text, team: { type: 'object', properties: team } }),
            ),
          },
        },
      },
    }),
  )
  const rows = (list: string) =>
    Array.from({ length: sizeOf(list) }, (_, index) => rowAt(list, index))
  const teams = rows('/api/teams')
  const users = rows('/api/users')
  expect([teams.length, users.length]).toEqual([5, 25])
  expect(users.every((user) => teams.some((item) => item?.id === user?.teamId))).toBe(true)
  for (const user of users) expect(teams).toContainEqual(user?.team)
  // Somebody may ask for more of them.
  expect(rowAt('/api/teams', 7)?.name).toBe('Team 8')
})

test('reads paths that leave out what the server address has', () => {
  const file = {
    ...fileWith({ '/users': { get: { responses: { 200: json({ type: 'array', items: {} }) } } } }),
    servers: [{ url: 'https://api.example.com/api' }],
  }
  expect([...read(file).apis.keys()]).toEqual(['GET /api/users'])
})

test('a schema that holds itself ends', () => {
  const file = fileWith(
    { '/api/menus': { get: { responses: { 200: json({ $ref: '#/components/schemas/Menu' }) } } } },
    {
      Menu: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          children: { type: 'array', items: { $ref: '#/components/schemas/Menu' } },
        },
      },
    },
  )
  expect(read(file).apis.size).toBe(1)
})

test.each([
  [null, 'không phải tài liệu API'],
  [{ swagger: '2.0', paths: {} }, 'OpenAPI 3'],
  [fileWith({}), 'không có API nào'],
  [fileWith({ '/other/x': { get: {} } }), 'nằm dưới /api/'],
])('refuses %j', (file, message) => {
  expect(readOpenApi(file, '/api/')).toMatchObject({
    ok: false,
    message: expect.stringContaining(message) as string,
  })
})

const status = { ...text, enum: ['pending', 'shipped', 'cancelled'] }
const orderFile = () => {
  const order = { type: 'object', properties: { id: number, status, note: text } }
  const act = (request: object | undefined, answer: object, code = 200) => ({
    ...(request && { requestBody: json({ type: 'object', properties: request }) }),
    responses: { [code]: json(answer) },
  })
  return fileWith({
    '/api/orders': { get: { responses: { 200: json({ type: 'array', items: order }) } } },
    '/api/orders/{id}': { get: { responses: { 200: json(order) } } },
    '/api/orders/{id}/status': { patch: act({ to: status, reason: text }, order) },
    '/api/orders/{id}/cancel': {
      post: act(undefined, { type: 'object', properties: { ok: text } }),
    },
    '/api/orders/{id}/decision': { post: act({ result: status }, order) },
    '/api/orders/{id}/print': { post: act({ copies: number }, order) },
    '/api/orders/{id}/notes': {
      get: { responses: { 200: json(listOf({ id: number, body: text })) } },
      post: act({ body: text }, { type: 'object', properties: { id: number, body: text } }, 201),
    },
  })
}

test('an action of an API file changes the row it is about', async () => {
  const session = appWith([read(orderFile())])
  const statusOf = async (id: number) =>
    ((await call(session, 'GET', `/api/orders/${id}`)).body as { status: string }).status
  // More than once: what was sent before must not count as a field of the order.
  for (const to of ['shipped', 'pending', 'shipped']) {
    const { body } = await call(session, 'PATCH', '/api/orders/1/status', { to, reason: 'x' })
    expect(body).toMatchObject({ id: 1, status: to })
    expect(await statusOf(1)).toBe(to)
  }
  const cancelled = await call(session, 'POST', '/api/orders/1/cancel')
  expect(cancelled.status).toBe(200)
  expect(cancelled.body).toHaveProperty('ok')
  expect(await statusOf(1)).toBe('cancelled')
  const decided = await call(session, 'POST', '/api/orders/1/decision', { result: 'pending' })
  expect(decided.body).toMatchObject({ id: 1, status: 'pending' })
  expect(await statusOf(1)).toBe('pending')
  // The field itself was sent, which says more than the name of the address.
  await call(session, 'POST', '/api/orders/1/cancel', { status: 'shipped' })
  expect(await statusOf(1)).toBe('shipped')
  expect((await call(session, 'POST', '/api/orders/99/cancel')).status).toBe(404)
})

test('an address that only looks like an action changes nothing', async () => {
  const session = appWith([read(orderFile())])
  const before = (await call(session, 'GET', '/api/orders')).body
  expect((await call(session, 'POST', '/api/orders/1/print', { copies: 2 })).status).toBe(200)
  // A list of its own gets the new row.
  await call(session, 'POST', '/api/orders/1/notes', { body: 'Gọi trước' })
  const notes = (await call(session, 'GET', '/api/orders/1/notes')).body
  expect(notes).toContainEqual(expect.objectContaining({ body: 'Gọi trước' }))
  expect((await call(session, 'GET', '/api/orders')).body).toEqual(before)
})
