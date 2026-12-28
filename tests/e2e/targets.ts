// Each spec file has its own ports, so they can run at the same time.
export type Target = {
  app: string
  bridgePort: number
  /** Build with Playground. */
  onUrl: string
}

export const DEMO = {
  app: 'demo-react',
  bridgePort: 4329,
  onUrl: 'http://localhost:5183',
  /** Normal build, without Playground. */
  offUrl: 'http://localhost:5184',
} satisfies Target & { offUrl: string }

export const PILOT = {
  app: 'pilot',
  bridgePort: 4330,
  onUrl: 'http://localhost:5185',
  offUrl: 'http://localhost:5186',
} satisfies Target & { offUrl: string }

export const PANEL = {
  app: 'pilot',
  bridgePort: 4332,
  onUrl: 'http://localhost:5189',
} satisfies Target

export const EDITOR = {
  app: 'pilot',
  bridgePort: 4333,
  onUrl: 'http://localhost:5190',
} satisfies Target
