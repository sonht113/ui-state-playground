import { SCENARIO_LIMITS } from '@ui-state-playground/contracts'
import { z } from 'zod'
import { BacklogTicket, DESCRIPTION_LIMIT } from '../backlog.ts'

export type BacklogServerConfig = {
  /** Backlog space origin, for example https://team.backlog.com. */
  origin: string
  apiKey: string
  projects: Readonly<Record<string, { projectId: number; issueTypeId: number; priorityId: number }>>
  /** Uses the host app's session and checks permission to file bugs. */
  authorize: (request: Request) => boolean | Promise<boolean>
}

// The envelope may escape characters that were already part of the scenario JSON.
const BODY_LIMIT = 2 * SCENARIO_LIMITS.fileBytes + 6 * DESCRIPTION_LIMIT + 4096
const scenarioTag = z.object({ version: z.literal(1), id: z.string() })
const attachmentResult = z.object({ id: z.int().positive() })
const issueResult = z.object({ issueKey: z.string().min(1) })

async function readTicket(request: Request) {
  const reader = request.body?.getReader()
  if (!reader) return undefined
  const decoder = new TextDecoder()
  let bytes = 0
  let text = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > BODY_LIMIT) {
        await reader.cancel()
        return undefined
      }
      text += decoder.decode(value, { stream: true })
    }
    const ticket = BacklogTicket.safeParse(JSON.parse(text + decoder.decode()))
    if (!ticket.success) return undefined
    const { attachment } = ticket.data
    const scenario = scenarioTag.safeParse(JSON.parse(attachment.text))
    if (scenario.success && attachment.name === `${scenario.data.id}.v1.json`) return ticket.data
  } catch {
    return undefined
  } finally {
    reader.releaseLock()
  }
}

const fail = (status: number, error: string, retryable = true) =>
  Response.json({ error, retryable }, { status })

/** Mount as a same-origin POST route in the QC app's backend. */
export function createBacklogHandler(config: BacklogServerConfig) {
  const origin = new URL(config.origin)
  if (origin.protocol !== 'https:' || origin.username || origin.password) {
    throw new Error('Backlog origin must be an HTTPS URL without credentials.')
  }
  if (!config.apiKey?.trim()) throw new Error('Backlog API key is required.')

  const post = (path: string, body: FormData | URLSearchParams) =>
    fetch(new URL(`/api/v2/${path}`, origin), {
      method: 'POST',
      headers: { 'Backlog-API-Key': config.apiKey },
      redirect: 'error',
      signal: AbortSignal.timeout(12_000),
      body,
    })

  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return fail(405, 'Endpoint Backlog chỉ nhận yêu cầu POST.')
    if (
      request.headers.get('origin') !== new URL(request.url).origin ||
      !(await config.authorize(request))
    ) {
      return fail(403, 'Bạn chưa có quyền tạo ticket Backlog trong app này.')
    }
    const mediaType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
    if (mediaType !== 'application/json') {
      return fail(415, 'Endpoint Backlog yêu cầu nội dung JSON.')
    }
    const ticket = await readTicket(request)
    if (!ticket) return fail(400, 'Nội dung báo lỗi hoặc file kịch bản không hợp lệ hoặc quá lớn.')
    const project = Object.hasOwn(config.projects, ticket.project)
      ? config.projects[ticket.project]
      : undefined
    if (!project) {
      return fail(400, 'Project Backlog này chưa được cấu hình cho app.')
    }

    const files = new FormData()
    files.append(
      'file',
      new Blob([ticket.attachment.text], { type: 'application/json' }),
      ticket.attachment.name,
    )
    let attachmentId: number
    try {
      const response = await post('space/attachment', files)
      if (!response.ok)
        return fail(502, `Backlog không nhận file kịch bản (HTTP ${response.status}).`)
      attachmentId = attachmentResult.parse(await response.json()).id
    } catch {
      return fail(502, 'Không tải được file kịch bản lên Backlog. Bạn có thể thử lại.')
    }

    try {
      const response = await post(
        'issues',
        new URLSearchParams({
          projectId: String(project.projectId),
          issueTypeId: String(project.issueTypeId),
          priorityId: String(project.priorityId),
          summary: ticket.title,
          description: ticket.description,
          'attachmentId[]': String(attachmentId),
        }),
      )
      if (response.ok) {
        const { issueKey } = issueResult.parse(await response.json())
        return Response.json(
          { issueKey, url: new URL(`/view/${encodeURIComponent(issueKey)}`, origin).href },
          { status: 201 },
        )
      }
      if (response.status >= 400 && response.status < 500 && response.status !== 408) {
        return fail(
          502,
          `Backlog từ chối tạo ticket (HTTP ${response.status}). Kiểm tra quyền và cấu hình project.`,
        )
      }
    } catch {
      // The issue may already exist when a response is lost or cannot be read.
    }
    return fail(
      502,
      'Chưa xác nhận được kết quả. Kiểm tra Backlog trước khi gửi lại để tránh trùng ticket.',
      false,
    )
  }
}
