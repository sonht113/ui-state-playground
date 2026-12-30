import { SCENARIO_LIMITS } from '@ui-state-playground/contracts'
import { z } from 'zod'

export type BacklogConfig = {
  /** A same-origin POST route outside the mocked API prefix. */
  endpoint: `/${string}`
  /** Backlog project keys available for this app. */
  projects: readonly string[]
}

export const TITLE_LIMIT = 255
export const DESCRIPTION_LIMIT = 30_000

export const BacklogTicket = z.strictObject({
  project: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(TITLE_LIMIT),
  description: z
    .string()
    .max(DESCRIPTION_LIMIT)
    .refine((text) => !!text.trim()),
  attachment: z.strictObject({
    name: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}\.v1\.json$/),
    text: z
      .string()
      .min(1)
      .refine((text) => new TextEncoder().encode(text).length <= SCENARIO_LIMITS.fileBytes),
  }),
})

export const BacklogIssue = z.object({
  issueKey: z.string().min(1),
  url: z.url({ protocol: /^https?$/ }),
})

export const BacklogFailure = z.object({ error: z.string().min(1), retryable: z.boolean() })

export type BacklogTicket = z.input<typeof BacklogTicket>
export type BacklogIssue = z.output<typeof BacklogIssue>

export type TicketSubmission =
  | { status: 'sending' }
  | { status: 'created'; issue: BacklogIssue }
  | { status: 'failed'; error: string; retryable: boolean }

const UNKNOWN: TicketSubmission = {
  status: 'failed',
  error: 'Chưa xác nhận được kết quả. Kiểm tra Backlog trước khi gửi lại để tránh trùng ticket.',
  retryable: false,
}

export async function submitTicket(
  endpoint: BacklogConfig['endpoint'],
  ticket: BacklogTicket,
): Promise<TicketSubmission> {
  try {
    const url = new URL(endpoint, location.origin)
    if (url.origin !== location.origin) {
      return {
        status: 'failed',
        error: 'Địa chỉ gửi ticket phải cùng domain với app.',
        retryable: true,
      }
    }
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ticket),
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
    })
    const body: unknown = await response.json()
    if (response.ok) {
      const result = BacklogIssue.safeParse(body)
      if (result.success) return { status: 'created', issue: result.data }
    } else {
      const result = BacklogFailure.safeParse(body)
      if (result.success) return { status: 'failed', ...result.data }
    }
  } catch {
    return UNKNOWN
  }
  return UNKNOWN
}
