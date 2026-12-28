import {
  type Endpoints,
  parseScenarioFile,
  SCENARIO_LIMITS,
  type Scenario,
  type ScenarioResult,
} from '@ui-state-playground/contracts'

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

export function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // The browser has to start reading it first.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
