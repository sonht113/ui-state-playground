// Switches for reproducing situations. Kept per tab, so two tabs can differ.
const DEFAULTS = {
  /** The bug QC should catch: a failed delete is never rolled back. */
  brokenDelete: false,
  /** The app silently repeats a failed delete once. */
  retryDelete: false,
  /** The app already has its own service worker. */
  ownWorker: false,
  /** Talk to the test server even in a build that contains Playground. */
  mockOff: false,
}
export type LabOption = keyof typeof DEFAULTS

const KEY = 'pilot:lab'

export const lab: typeof DEFAULTS = {
  ...DEFAULTS,
  ...JSON.parse(sessionStorage.getItem(KEY) ?? '{}'),
}

export function setLab(option: LabOption, value: boolean) {
  sessionStorage.setItem(KEY, JSON.stringify({ ...lab, [option]: value }))
  location.reload()
}
