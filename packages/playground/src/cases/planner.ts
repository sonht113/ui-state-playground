import type { Session } from '../session.ts'
import { planCase, type CaseEdit, type CasePlan } from './compile.ts'
import { contentOf, type TestCase } from './parse.ts'

/** Remembers the plans, because a list of test cases needs all of them again for each change. */
export function createPlanner(session: Session) {
  const plans = new Map<string, CasePlan>()
  return (test: TestCase, edit: CaseEdit = {}): CasePlan => {
    const about = `${contentOf(test)}${JSON.stringify(edit)}`
    const plan = plans.get(about) ?? planCase(test, edit, session)
    plans.set(about, plan)
    return plan
  }
}
