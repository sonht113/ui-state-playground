import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** Where the example is installed for the tests, away from the packages of this repo. */
export const OUTSIDE = join(tmpdir(), 'ui-state-playground-example')
