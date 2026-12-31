import {
  parseScenarioFile,
  SCENARIO_LIMITS,
  type Endpoints,
  type Scenario,
  type ScenarioError,
  type ScenarioResult,
} from '@ui-state-playground/contracts'
import { parseCases, type ParsedCases } from '../cases/parse.ts'
import type { readOpenApi, Spec } from '../spec/openapi.ts'

export const fileName = ({ id }: Scenario) => `${id}.v1.json`

/** The scenario as it was before any request, readable unless that makes the file too large. */
export function toFileText(scenario: Scenario): string {
  const text = `${JSON.stringify(scenario, null, 2)}\n`
  const fits = new TextEncoder().encode(text).length <= SCENARIO_LIMITS.fileBytes
  return fits ? text : JSON.stringify(scenario)
}

export async function readScenarioFile(file: File, endpoints: Endpoints): Promise<ScenarioResult> {
  const fail = (message: string): ScenarioResult => ({ ok: false, errors: [{ path: '', message }] })
  // Checked before reading, so a huge file does not freeze the tab.
  if (file.size > SCENARIO_LIMITS.fileBytes) return fail('File lớn hơn 1 MiB.')
  try {
    return parseScenarioFile(await file.text(), endpoints)
  } catch {
    return fail('Không đọc được file này.')
  }
}

/** A large backend describes itself in a few MB. */
const MAX_API_BYTES = 5 * 1024 * 1024

export type AnyFile =
  | { kind: 'scenario'; scenario: Scenario }
  | { kind: 'api'; content: unknown; spec: Spec }
  | { kind: 'cases'; parsed: ParsedCases }
  | { kind: 'errors'; errors: ScenarioError[] }

/** Finds out what a file is by what is in it, so that nobody has to choose first. */
export async function readAnyFile(
  file: File,
  endpoints: Endpoints,
  readApi: (content: unknown) => ReturnType<typeof readOpenApi>,
): Promise<AnyFile> {
  const fail = (message: string): AnyFile => ({ kind: 'errors', errors: [{ path: '', message }] })
  if (file.size > MAX_API_BYTES) return fail('File lớn hơn 5 MB.')
  let text: string
  try {
    text = await file.text()
  } catch {
    return fail('Không đọc được file này.')
  }
  if (/^\s*["']?(openapi|swagger)["']?\s*:/m.test(text) && !/^\s*\{/.test(text)) {
    return fail('Đây là file API dạng YAML. Xin dev bản .json, Swagger xuất được cả hai.')
  }
  if (!/^\uFEFF?\s*[[{]/.test(text) && !/\.json$/i.test(file.name)) {
    return { kind: 'cases', parsed: parseCases(text) }
  }
  let content: unknown
  try {
    content = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    // The reader of scenarios says what is wrong.
  }
  if (typeof content === 'object' && content && ('openapi' in content || 'swagger' in content)) {
    const result = readApi(content)
    return result.ok ? { kind: 'api', content, spec: result.spec } : fail(result.message)
  }
  const result = await readScenarioFile(file, endpoints)
  return result.ok
    ? { kind: 'scenario', scenario: result.scenario }
    : { kind: 'errors', errors: result.errors }
}

export function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // The browser has to start reading it first.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
