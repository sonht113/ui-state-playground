import type { Scenario } from '@ui-state-playground/contracts'
import type { BacklogConfig } from './backlog.ts'
import type { ApiEndpoint } from './engine/engine.ts'
import type { PeopleConfig } from './fixtures/people.ts'

export type PlaygroundConfig = {
  api: {
    /** Defaults to the origin of the page. */
    origin?: string
    /** Requests under this path are mocked or blocked, for example `/api/`. */
    prefix: `/${string}/`
    /** Scenarios may only refer to these, by alias. Not needed for what `openapi` describes. */
    endpoints?: Record<string, ApiEndpoint>
    /**
     * The OpenAPI 3 file of the backend, or several. Its APIs answer with sample data that fits
     * their types. A person can add or replace a file in the panel.
     */
    openapi?: unknown
  }
  /** Scenario v1 objects, checked on start. The first one runs in a new tab. */
  scenarios?: readonly unknown[]
  /** Test cases in Markdown, for everybody who opens this build. The panel shows the format. */
  testCases?: string | readonly string[]
  /** Drops cached data and reloads it. Called each time a scenario starts. */
  refresh: () => Promise<unknown>
  /** Adds made-up people to the editor. Left out when no fixture holds people. */
  people?: PeopleConfig
  /**
   * Starts with the real API until a person turns the mock on, in that tab only. For a build that
   * everybody uses, such as the one on the dev server.
   */
  startOff?: boolean
  /** Names this build in bug reports, for example a commit. */
  build?: string
  /** Enables ticket creation in the share view. */
  backlog?: BacklogConfig
  bridgePort?: number
  /**
   * Where the app serves the mock worker, `/mockServiceWorker.js` by default. An app under a
   * sub path passes `${import.meta.env.BASE_URL}mockServiceWorker.js`.
   */
  workerUrl?: string
}

/** The same with everything filled in, and with the APIs of the files. */
export type AppConfig = Omit<PlaygroundConfig, 'api' | 'scenarios'> & {
  api: PlaygroundConfig['api'] & { endpoints: Record<string, ApiEndpoint> }
  scenarios: readonly unknown[]
}

/** For an app that has no scenarios of its own yet. */
export const NORMAL: Scenario = {
  version: 1,
  id: 'normal',
  name: 'Bình thường',
  fixtures: {},
  rules: [],
}
