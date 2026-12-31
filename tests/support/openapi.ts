const json = (schema: object) => ({ content: { 'application/json': { schema } } })
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` })
const id = { name: 'id', in: 'path', required: true, schema: { type: 'integer' } }

/** What the backend of the pilot app would describe about itself. */
export const pilotApi = (version = '1.0') => ({
  openapi: '3.0.3',
  info: { title: 'Pilot API', version },
  paths: {
    '/api/users': {
      get: {
        summary: 'Danh sách người dùng',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
        responses: { 200: json(ref('UserPage')) },
      },
      post: {
        summary: 'Tạo người dùng',
        requestBody: json(ref('UserInput')),
        responses: { 201: json(ref('User')) },
      },
    },
    '/api/users/{id}': {
      parameters: [id],
      get: { summary: 'Xem người dùng', responses: { 200: json(ref('User')) } },
      patch: { summary: 'Đổi người dùng', responses: { 200: json(ref('User')) } },
      delete: { summary: 'Bỏ người dùng', responses: { 204: { description: 'Đã xóa' } } },
    },
    '/api/stats/total': {
      get: {
        summary: 'Tổng số',
        responses: {
          200: json({
            type: 'object',
            properties: { total: { type: 'integer' }, active: { type: 'integer' } },
          }),
        },
      },
    },
  } as Record<string, object>,
  components: {
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          role: { type: 'string', enum: ['owner', 'admin', 'member'] },
          email: { type: 'string', format: 'email' },
          active: { type: 'boolean' },
          avatar: { type: 'string', nullable: true },
          joinedAt: { type: 'string', format: 'date-time' },
        },
      },
      UserInput: {
        type: 'object',
        properties: { name: { type: 'string' }, email: { type: 'string' } },
      },
      UserPage: {
        type: 'object',
        properties: {
          items: { type: 'array', items: ref('User') },
          total: { type: 'integer' },
        },
      },
    },
  },
})
