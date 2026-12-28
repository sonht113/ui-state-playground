export const describeTarget = (endpoint: string, params: Record<string, string> = {}) =>
  [
    endpoint,
    ...Object.entries(params)
      .filter(([, value]) => value)
      .map((pair) => pair.join('=')),
  ].join(' ')

type Turn = { status: number | string; delayMs: number | string }

export const describeTurns = (turns: readonly Turn[]) =>
  turns
    .map(({ status, delayMs }) => (Number(delayMs) ? `${status} sau ${delayMs} ms` : status))
    .join(' → ')
