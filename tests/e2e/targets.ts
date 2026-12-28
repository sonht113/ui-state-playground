// Each app has its own ports, so the two spec files can run at the same time.
export const DEMO = {
  app: 'demo-react',
  bridgePort: 4329,
  onUrl: 'http://localhost:5183',
  offUrl: 'http://localhost:5184',
}
export const PILOT = {
  app: 'pilot',
  bridgePort: 4330,
  onUrl: 'http://localhost:5185',
  offUrl: 'http://localhost:5186',
}
export type Target = typeof DEMO
