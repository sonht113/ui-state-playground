import { NETWORK_ERROR, type Status } from '@ui-state-playground/contracts'

/** What people read. Also takes text that is still being typed. */
export const describeStatus = (status: Status | string | null) =>
  status === NETWORK_ERROR ? 'mất mạng' : String(status)

export const isFailure = (status: Status | null) => typeof status !== 'number' || status >= 400
