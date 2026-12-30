import { afterEach, expect, test, vi } from 'vitest'
import { createBacklogHandler } from './server.ts'

const app = 'https://qc.example.com'
const file = '{ "version": 1, "id": "empty" }\n'
const ticket = {
  project: 'WEB',
  title: 'Danh sách hiện sai',
  description: 'Kết quả thực tế:\nHiện một dòng\n',
  attachment: { name: 'empty.v1.json', text: file },
}
const post = (body: unknown = ticket, origin = app) =>
  new Request(`${app}/__playground/backlog`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', origin },
    body: JSON.stringify(body),
  })
const handle = createBacklogHandler({
  origin: 'https://team.backlog.com',
  apiKey: 'test-key',
  projects: { WEB: { projectId: 10, issueTypeId: 4, priorityId: 3 } },
  authorize: () => true,
})

afterEach(() => vi.unstubAllGlobals())

test('uploads the exact scenario before creating an issue with the attachment ID', async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ id: 99 }))
    .mockResolvedValueOnce(Response.json({ issueKey: 'WEB-23' }, { status: 201 }))
  vi.stubGlobal('fetch', send)

  const result = await handle(post())
  expect(result.status).toBe(201)
  expect(await result.json()).toEqual({
    issueKey: 'WEB-23',
    url: 'https://team.backlog.com/view/WEB-23',
  })
  expect(send).toHaveBeenCalledTimes(2)
  const [uploadUrl, upload] = send.mock.calls[0]!
  expect(String(uploadUrl)).toBe('https://team.backlog.com/api/v2/space/attachment')
  expect(upload).toMatchObject({
    method: 'POST',
    headers: { 'Backlog-API-Key': 'test-key' },
    redirect: 'error',
  })
  const attachment = (upload?.body as FormData).get('file') as File
  expect(attachment.name).toBe(ticket.attachment.name)
  expect(attachment.type).toBe('application/json')
  expect(await attachment.text()).toBe(file)

  const [issueUrl, issue] = send.mock.calls[1]!
  expect(String(issueUrl)).toBe('https://team.backlog.com/api/v2/issues')
  expect(Object.fromEntries(issue?.body as URLSearchParams)).toEqual({
    projectId: '10',
    issueTypeId: '4',
    priorityId: '3',
    summary: ticket.title,
    description: ticket.description,
    'attachmentId[]': '99',
  })
})

test('rejects another origin, an unconfigured project and invalid JSON before uploading', async () => {
  const send = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', send)
  expect((await handle(post(ticket, 'https://other.example.com'))).status).toBe(403)
  expect((await handle(post({ ...ticket, project: 'OTHER' }))).status).toBe(400)
  expect(
    (await handle(post({ ...ticket, attachment: { ...ticket.attachment, text: 'broken' } })))
      .status,
  ).toBe(400)
  expect(send).not.toHaveBeenCalled()
})

test('an upload failure leaves an issue uncreated and can be retried', async () => {
  const send = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 403 }))
  vi.stubGlobal('fetch', send)
  const result = await handle(post())
  expect(result.status).toBe(502)
  expect(await result.json()).toMatchObject({ retryable: true })
  expect(send).toHaveBeenCalledTimes(1)
})

test('a lost create response does not invite a duplicate submission', async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ id: 99 }))
    .mockRejectedValueOnce(new TypeError('connection lost'))
  vi.stubGlobal('fetch', send)
  const result = await handle(post())
  expect(result.status).toBe(502)
  expect(await result.json()).toMatchObject({ retryable: false })
  expect(send).toHaveBeenCalledTimes(2)
})
