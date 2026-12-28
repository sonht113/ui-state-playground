// Spec files that pair with Claude have their own ports, so they can run at the same time.
export type Target = {
  app: string
  bridgePort: number
  /** Build with Playground. */
  onUrl: string
}

/** Build with Playground for one bridge port, inside the folder of the app. */
export const distOf = (bridgePort: number) => `dist-e2e/${bridgePort}`

export const DEMO: Target = {
  app: 'demo-react',
  bridgePort: 4329,
  onUrl: 'http://localhost:5183',
}

export const PILOT: Target = {
  app: 'pilot',
  bridgePort: 4330,
  onUrl: 'http://localhost:5185',
}

export const PANEL: Target = {
  app: 'pilot',
  bridgePort: 4332,
  onUrl: 'http://localhost:5189',
}

export const EDITOR: Target = {
  app: 'pilot',
  bridgePort: 4333,
  onUrl: 'http://localhost:5190',
}
