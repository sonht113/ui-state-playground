import { z } from 'zod'

export * from './endpoints.ts'
export * from './scenario.ts'

export const DEFAULT_BRIDGE_PORT = 4319

export const Preset = z.enum(['normal', 'empty'])
export type Preset = z.infer<typeof Preset>

export const TabState = z.strictObject({
  preset: Preset,
  rowCount: z.number().int().min(0).max(1000),
  proposal: z
    .strictObject({
      preset: Preset,
      status: z.enum([
        'pending',
        'applying',
        'applied',
        // The preset changed, but the open screen did not request the endpoint.
        'applied_unused',
        'rejected',
        'expired',
        'cancelled',
        'failed',
      ]),
    })
    .nullable(),
})
export type TabState = z.infer<typeof TabState>

export const Registry = z.array(
  z.strictObject({
    alias: z.literal('users.list'),
    method: z.literal('GET'),
    presets: z.array(Preset),
  }),
)
export type Registry = z.infer<typeof Registry>

const requestId = z.uuid()

export const TabMessage = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('pair'), code: z.string().max(32) }),
  z.strictObject({ type: z.literal('registry'), requestId, registry: Registry }),
  z.strictObject({ type: z.literal('state'), requestId, state: TabState }),
  // accepted: false means another proposal is still waiting for the user or being applied.
  z.strictObject({ type: z.literal('proposed'), requestId, accepted: z.boolean() }),
])
export type TabMessage = z.infer<typeof TabMessage>

export const ServerMessage = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('paired') }),
  z.strictObject({ type: z.literal('pair_error'), reason: z.enum(['invalid_code', 'busy']) }),
  z.strictObject({ type: z.literal('get_registry'), requestId }),
  z.strictObject({ type: z.literal('get_state'), requestId }),
  z.strictObject({ type: z.literal('propose'), requestId, preset: Preset }),
])
export type ServerMessage = z.infer<typeof ServerMessage>
