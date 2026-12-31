import { parseScenario, type Endpoints, type Scenario } from '@ui-state-playground/contracts'
import { Dexie, liveQuery, type Subscription, type Table } from 'dexie'
import { createStore } from 'zustand/vanilla'
import type { Session } from '../session.ts'
import { copyOf, freeId, isSame } from './ids.ts'

/** Keeps the list that Claude reads well below the size limit of one message. */
export const MAX_SAVED = 100
const TIMEOUT_MS = 3000

/** The scenario carries its own schema version. */
type StoredScenario = { id: string; scenario: unknown }

type LibraryState = {
  /** `failed`: scenarios stay in this tab only. */
  status: 'loading' | 'ready' | 'failed'
  /** In this tab, but not in the library. */
  unsaved: readonly Scenario[]
  /** Saved scenarios that this build of the app cannot run. They are left alone. */
  hidden: number
  /** What happened last, when the person should know. */
  note: string | null
}

export type Library = ReturnType<typeof createLibrary>

class LibraryFull extends Error {}

const inTime = <T>(work: PromiseLike<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('IndexedDB does not answer')), TIMEOUT_MS)
  })
  return Promise.race([work, late]).finally(() => clearTimeout(timer))
}

const without = (items: readonly Scenario[], id: string) => items.filter((item) => item.id !== id)

/**
 * Keeps people's scenarios in IndexedDB, shared by the tabs of this origin, and lists them in the
 * session. The running scenario is a copy of this tab, so other tabs cannot change it.
 */
export function createLibrary(
  session: Session,
  endpoints: Endpoints,
  { unsaved = [], note = null }: { unsaved?: readonly Scenario[]; note?: string | null } = {},
) {
  const store = createStore<LibraryState>(() => ({ status: 'loading', unsaved, hidden: 0, note }))
  const db = new Dexie('ui-state-playground')
  db.version(1).stores({ scenarios: 'id' })
  const table: Table<StoredScenario, string> = db.table('scenarios')

  let saved: readonly Scenario[] = []
  let subscription: Subscription | null = null
  let closed = false

  function publish(change: Partial<LibraryState> = {}) {
    if (closed) return
    const state = { ...store.getState(), ...change }
    const { scenario, isTrial } = session.store.getState()
    // Belongs to the app or is only being tried, so it is not missing from the library.
    const isApart = isTrial || session.isPreset(scenario.id)
    // Saved after all, for example by a request that seemed to have failed.
    const savedAfterAll = (item: Scenario) => saved.some((other) => isSame(item, other))
    if (state.unsaved.some(savedAfterAll)) {
      state.unsaved = state.unsaved.filter((item) => !savedAfterAll(item))
    }
    const listed = [...saved, ...state.unsaved].some(({ id }) => id === scenario.id)
    // Deleted in another tab, or the library cannot be read. This tab still has it.
    if (state.status !== 'loading' && !listed && !isApart) {
      state.unsaved = [...state.unsaved, scenario]
    }
    const own = new Set(state.unsaved.map(({ id }) => id))
    const drafts = [...saved.filter(({ id }) => !own.has(id)), ...state.unsaved]
    if (state.status === 'loading' && !drafts.some(({ id }) => id === scenario.id)) {
      if (!isApart) drafts.push(scenario)
    }
    session.setDrafts(drafts.sort((a, b) => a.name.localeCompare(b.name, 'vi')))
    store.setState(state)
  }

  function show(items: readonly StoredScenario[]) {
    saved = items.flatMap(({ scenario }) => {
      const result = parseScenario(scenario, endpoints)
      return result.ok && !session.isPreset(result.scenario.id) ? [result.scenario] : []
    })
    publish({ status: 'ready', hidden: items.length - saved.length })
  }

  /** Follows changes made by any tab. */
  async function watch() {
    try {
      // A live query alone stays silent when the database cannot be opened.
      await db.open()
      if (subscription || closed) return
      subscription = liveQuery(() => table.toArray()).subscribe({ next: show, error: fail })
    } catch {
      fail()
    }
  }
  function fail() {
    subscription?.unsubscribe()
    subscription = null
    publish({ status: 'failed' })
  }
  publish()
  void watch()
  const slow = setTimeout(() => {
    if (store.getState().status === 'loading') publish({ status: 'failed' })
  }, TIMEOUT_MS)

  /** Opens the database again when that failed before. */
  const change = <T>(work: () => PromiseLike<T>) => inTime(db.open().then(work))

  /**
   * Saves a checked scenario and returns it, under another id when its own is taken.
   * `base` is the version it replaces. When the library holds something else by now, both stay.
   * Never rejects: what cannot be saved is kept in this tab.
   */
  async function save(draft: Scenario, base?: Scenario): Promise<Scenario> {
    const mine = store.getState().unsaved
    const inTab = (id: string) => session.isPreset(id) || mine.some((item) => item.id === id)
    // An unsaved scenario that is edited or saved again keeps its id.
    const own = base?.id === draft.id && mine.some(({ id }) => id === draft.id)
    try {
      let note: string | null = null
      const stored = await change(() =>
        db.transaction('rw', table, async () => {
          const ids = new Set(await table.toCollection().primaryKeys())
          const current = await table.get(draft.id)
          const replaces = current && base && isSame(current.scenario, base)
          if (!replaces && ids.size >= MAX_SAVED) throw new LibraryFull()
          let scenario = draft
          if (!replaces && (current || (inTab(draft.id) && !own))) {
            if (base) {
              scenario = copyOf(draft, 'copy', '(bản riêng)')
              note = 'Kịch bản này đã đổi ở tab khác, nên bản của bạn được lưu riêng.'
            }
            const id = freeId(scenario.id, (wanted) => ids.has(wanted) || inTab(wanted))
            scenario = { ...scenario, id }
          }
          await table.put({ id: scenario.id, scenario })
          return scenario
        }),
      )
      saved = [...without(saved, stored.id), stored]
      publish({
        status: 'ready',
        note,
        unsaved: own ? without(store.getState().unsaved, draft.id) : store.getState().unsaved,
      })
      void watch()
      return stored
    } catch (error) {
      // The older version in the library stays as it is.
      const isTaken = (id: string) => inTab(id) || saved.some((item) => item.id === id)
      const kept = own ? draft : { ...draft, id: freeId(draft.id, isTaken) }
      const full = error instanceof LibraryFull
      publish({
        unsaved: [...without(store.getState().unsaved, kept.id), kept],
        note: full ? `Thư viện đã đủ ${MAX_SAVED} kịch bản. Xóa bớt rồi lưu lại.` : null,
      })
      return kept
    }
  }

  /** Tries again to save everything that is only in this tab. */
  async function saveAll() {
    const { scenario } = session.store.getState()
    for (const draft of store.getState().unsaved) {
      const stored = await save(draft, draft)
      if (draft.id === scenario.id && stored.id !== draft.id) await session.apply(stored.id)
    }
  }

  /** Changes only the name, so an edit made in another tab is kept. */
  async function rename(id: string, name: string) {
    const renamed = (items: readonly Scenario[]) =>
      items.map((item) => (item.id === id ? { ...item, name } : item))
    const { unsaved } = store.getState()
    if (!unsaved.some((item) => item.id === id)) {
      try {
        await change(() =>
          table
            .where('id')
            .equals(id)
            .modify((item) => {
              item.scenario = { ...(item.scenario as Scenario), name }
            }),
        )
      } catch {
        publish({ note: 'Không đổi được tên vì trình duyệt không cho lưu.' })
        return
      }
      saved = renamed(saved)
    }
    if (session.store.getState().scenario.id === id) session.rename(name)
    publish({ unsaved: renamed(unsaved), note: null })
  }

  async function remove(id: string) {
    const [first] = session.presets
    // First, because a running scenario is never dropped from the list.
    if (session.store.getState().scenario.id === id) void session.apply(first.id)
    const { unsaved } = store.getState()
    if (unsaved.some((item) => item.id === id)) {
      publish({ unsaved: without(unsaved, id), note: null })
      return
    }
    try {
      await change(() => table.delete(id))
      saved = without(saved, id)
      publish({ note: null })
    } catch {
      publish({ note: 'Không xóa được vì trình duyệt không cho ghi.' })
    }
  }

  return {
    store,
    save,
    saveAll,
    rename,
    remove,
    close() {
      closed = true
      clearTimeout(slow)
      subscription?.unsubscribe()
      db.close()
    },
  }
}
