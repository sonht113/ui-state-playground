import { z } from 'zod'
import { Method } from './endpoints.ts'
import { ScenarioId } from './scenario.ts'

export * from './endpoints.ts'
export * from './scenario.ts'

export const DEFAULT_BRIDGE_PORT = 4319

export const TabState = z.strictObject({
  /** Id of the running scenario. */
  preset: ScenarioId,
  /** Rows left in each fixture. */
  rows: z.record(z.string(), z.int().min(0)),
  proposal: z
    .strictObject({
      preset: ScenarioId,
      status: z.enum([
        'pending',
        'applying',
        'applied',
        // The scenario changed, but the open screen did not request anything it answers.
        'applied_unused',
        // Another scenario was chosen in the tab before this one finished loading.
        'replaced',
        'rejected',
        'expired',
        'cancelled',
        'failed',
      ]),
    })
    .nullable(),
})
export type TabState = z.infer<typeof TabState>

/** What Claude may know about the tab. Paths and origins are left out. */
export const Registry = z.strictObject({
  endpoints: z.array(z.strictObject({ alias: z.string(), method: Method })),
  presets: z.array(z.strictObject({ id: ScenarioId, name: z.string() })),
})
export type Registry = z.infer<typeof Registry>

const requestId = z.uuid()

export const TabMessage = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('pair'), code: z.string().max(32) }),
  z.strictObject({ type: z.literal('registry'), requestId, registry: Registry }),
  z.strictObject({ type: z.literal('state'), requestId, state: TabState }),
  z.strictObject({
    type: z.literal('proposed'),
    requestId,
    // busy: another proposal is still waiting for the user or being applied.
    result: z.enum(['pending', 'busy', 'unknown_preset']),
  }),
])
export type TabMessage = z.infer<typeof TabMessage>

export const ServerMessage = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('paired') }),
  z.strictObject({
    type: z.literal('pair_error'),
    // unknown_origin: the address of the page is not in PLAYGROUND_ORIGINS.
    reason: z.enum(['invalid_code', 'busy', 'unknown_origin']),
  }),
  z.strictObject({ type: z.literal('get_registry'), requestId }),
  z.strictObject({ type: z.literal('get_state'), requestId }),
  z.strictObject({ type: z.literal('propose'), requestId, preset: ScenarioId }),
])
export type ServerMessage = z.infer<typeof ServerMessage>
