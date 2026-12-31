import type { Scenario } from '@ui-state-playground/contracts'
import { Dexie, liveQuery, type Subscription, type Table } from 'dexie'
import { createStore } from 'zustand/vanilla'
import type { CaseEdit } from '../cases/compile.ts'
import { contentOf, parseCases, type CaseApi, type TestCase } from '../cases/parse.ts'
import type { PlaygroundConfig } from '../config.ts'
import type { Locale } from '../fixtures/people.ts'
import { readOpenApi, shapeOf, type Spec } from '../spec/openapi.ts'

const TIMEOUT_MS = 3000

export type CaseResult = {
  status: 'passed' | 'failed'
  at: number
  /** What the test case said then. The result is gone once it says something else. */
  of: string
}

/** What is stored about one test case. */
type StoredCase = {
  key: string
  /** Where it is in the list. */
  order: number
  /** Left out for a test case that comes with the app. */
  test?: TestCase
  edit?: CaseEdit
  result?: CaseResult
}
type StoredFile = { name: string; at: number; content: unknown }

export type CaseItem = TestCase & {
  edit: CaseEdit
  result?: CaseResult
  /** It comes with the app, so it cannot be removed here. */
  isBuiltIn: boolean
}

export type ApiFile = {
  spec: Spec
  /** When a person added it. Left out for a file that comes with the app. */
  at?: number
}

type FilesState = {
  cases: readonly CaseItem[]
  /** The browser does not keep anything: test cases stay in this tab only. */
  isBroken: boolean
}

/** What a new version of a file changes. All as method and path. */
export type ApiChanges = {
  old: Spec
  added: string[]
  changed: string[]
  removed: string[]
}

export type Files = Awaited<ReturnType<typeof openFiles>>

const asList = <T>(value: T | readonly T[] | undefined): readonly T[] =>
  value === undefined ? [] : Array.isArray(value) ? (value as readonly T[]) : [value as T]

/** Names of people in the sample data follow the language of the app. */
function localeOf(): Locale {
  const [language] = (document.documentElement.lang || navigator.language).split('-')
  return language === 'ja' || language === 'en' ? language : 'vi'
}

/** The API files and test cases that people add in the panel, next to the ones of the app. */
export async function openFiles(config: PlaygroundConfig) {
  const { prefix } = config.api
  const locale = localeOf()
  const read = (content: unknown) => readOpenApi(content, prefix, locale)

  // On its own, so that a problem here leaves the saved scenarios alone.
  const db = new Dexie('ui-state-playground-files')
  db.version(1).stores({ api: 'name', cases: 'key' })
  const apiTable: Table<StoredFile, string> = db.table('api')
  const caseTable: Table<StoredCase, string> = db.table('cases')

  const inTime = <T>(work: PromiseLike<T>): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('IndexedDB does not answer')), TIMEOUT_MS)
    })
    return Promise.race([work, late]).finally(() => clearTimeout(timer))
  }

  let stored: StoredCase[] = []
  let storedFiles: StoredFile[] = []
  let isBroken = false
  try {
    // Before the app starts, because its first requests need these APIs.
    await inTime(db.open())
    ;[storedFiles, stored] = await inTime(Promise.all([apiTable.toArray(), caseTable.toArray()]))
  } catch {
    isBroken = true
  }

  const builtIn = asList(config.api.openapi).map((content) => {
    const result = read(content)
    if (!result.ok) throw new Error(`api.openapi trong config không dùng được. ${result.message}`)
    return result.spec
  })
  /** Files of a person that do not fit this build of the app, for example after a new prefix. */
  const unusable: { name: string; message: string }[] = []
  const added = storedFiles
    .toSorted((a, b) => a.at - b.at)
    .flatMap(({ name, at, content }) => {
      const result = read(content)
      if (result.ok) return [{ spec: result.spec, at }]
      unusable.push({ name, message: result.message })
      return []
    })
  // A person who adds a file of the same name wants that one.
  const own = builtIn.filter(({ name }) => !added.some(({ spec }) => spec.name === name))
  const apiFiles: readonly ApiFile[] = [...own.map((spec) => ({ spec })), ...added]

  const given = asList(config.testCases).map(parseCases)
  for (const note of given.flatMap(({ notes }) => notes)) {
    console.warn(`Playground: testCases trong config. ${note}`)
  }
  const ofApp = [
    ...new Map(given.flatMap(({ cases }) => cases).map((item) => [item.key, item])).values(),
  ]
  const merge = (items: readonly StoredCase[]): CaseItem[] => {
    const byKey = new Map(items.map((item) => [item.key, item]))
    const itemOf = (test: TestCase, isBuiltIn: boolean): CaseItem => {
      const { edit = {}, result } = byKey.get(test.key) ?? {}
      const isSame = result?.of === contentOf(test)
      return { ...test, edit, isBuiltIn, ...(isSame && { result }) }
    }
    const known = ofApp.map((test) => itemOf(byKey.get(test.key)?.test ?? test, true))
    const others = items
      .filter(({ key, test }) => test && !ofApp.some((item) => item.key === key))
      .toSorted((a, b) => a.order - b.order)
      .flatMap(({ test }) => (test ? [itemOf(test, false)] : []))
    return [...known, ...others]
  }
  const store = createStore<FilesState>(() => ({ cases: merge(stored), isBroken }))

  let subscription: Subscription | undefined
  /** Changes that are shown already but not stored yet. */
  let pending = 0
  const show = (items: StoredCase[]) => {
    stored = items
    store.setState({ cases: merge(items) })
  }
  if (!isBroken) {
    // Follows the other tabs.
    subscription = liveQuery(() => caseTable.toArray()).subscribe({
      // What was read before a change is stored would take it back for a moment.
      next: (items) => {
        if (!pending) show(items)
      },
      error: () => store.setState({ isBroken: true }),
    })
  }

  /** Changes what is stored. Without a database the change lasts as long as the tab. */
  async function change(update: (items: readonly StoredCase[]) => StoredCase[]) {
    show(update(stored))
    pending++
    try {
      const items = await inTime(
        db.transaction('rw', caseTable, async () => {
          const next = update(await caseTable.toArray())
          await caseTable.clear()
          await caseTable.bulkPut(next)
          return next
        }),
      )
      if (pending === 1) show(items)
    } catch {
      store.setState({ isBroken: true })
    } finally {
      pending--
    }
  }
  const patch = (key: string, fields: Partial<StoredCase>) =>
    change((items) => {
      const old = items.find((item) => item.key === key) ?? { key, order: items.length }
      const next = { ...old, ...fields }
      return items.some((item) => item.key === key)
        ? items.map((item) => (item === old ? next : item))
        : [...items, next]
    })

  return {
    store,
    /** In the order they apply. They only change when the page is loaded again. */
    apiFiles,
    unusable,
    read,
    /** Whether the code of the app declares an API itself. */
    isDeclared: (shape: string) =>
      Object.values(config.api.endpoints ?? {}).some(
        ({ method, path }) => shapeOf(method, path) === shape,
      ),
    /** Compared with the file of the same name that is in use. */
    compare({ name, apis }: Spec): ApiChanges | undefined {
      const old = apiFiles.find(({ spec }) => spec.name === name)?.spec
      if (!old) return undefined
      const [known, next] = [[...old.apis.keys()], [...apis.keys()]]
      return {
        old,
        added: next.filter((shape) => !old.apis.has(shape)),
        changed: next.filter((shape) => {
          const before = old.apis.get(shape)
          return before && before.answers !== apis.get(shape)?.answers
        }),
        removed: known.filter((shape) => !apis.has(shape)),
      }
    },
    /** Takes the place of the one with the same name. Used after the page is loaded again. */
    saveApi: (content: unknown, { name }: Spec) =>
      inTime(apiTable.put({ name, at: Date.now(), content })),
    removeApi: (name: string) => inTime(apiTable.delete(name)),

    /** Adds test cases. One with a known key replaces it. */
    saveCases(tests: readonly TestCase[], keepEdits: boolean) {
      return change((items) => {
        const byKey = new Map(items.map((item) => [item.key, item]))
        let order = Math.max(-1, ...items.map((item) => item.order))
        for (const test of tests) {
          const old = byKey.get(test.key)
          byKey.set(test.key, {
            key: test.key,
            order: old?.order ?? ++order,
            test,
            ...(keepEdits && old?.edit && { edit: old.edit }),
            ...(old?.result && { result: old.result }),
          })
        }
        return [...byKey.values()]
      })
    },
    setResult: (item: CaseItem, status: CaseResult['status'] | undefined) =>
      patch(item.key, { result: status && { status, at: Date.now(), of: contentOf(item) } }),
    chooseApis: (key: string, apis: CaseApi[] | undefined) =>
      patch(key, { edit: apis && { apis } }),
    writeScenario: (key: string, scenario: Scenario) => patch(key, { edit: { scenario } }),
    clearResults: () => change((items) => items.map((item) => ({ ...item, result: undefined }))),
    /** The ones of the app stay, as they came. */
    removeCases: (keys: readonly string[]) =>
      change((items) => items.filter(({ key }) => !keys.includes(key))),
    close() {
      subscription?.unsubscribe()
      db.close()
    },
  }
}
