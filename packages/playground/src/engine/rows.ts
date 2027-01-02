import type { FixtureRow, Scenario } from '@ui-state-playground/contracts'

type RowId = FixtureRow['id']
/** What the app sent for a row. */
type Fields = Partial<FixtureRow>

/** Some apps send 0 or an empty text for a row that is new. */
const isUsable = (id: unknown): id is RowId =>
  typeof id === 'string' ? id !== '' : Number.isSafeInteger(id) && id !== 0

/** The same in every run, so that a scenario can be repeated. */
function nextId(used: readonly RowId[]): RowId {
  const numbers = used.map(Number)
  if (numbers.every(Number.isSafeInteger)) {
    const next = Math.max(0, ...numbers) + 1
    return used.some((id) => typeof id === 'string') ? String(next) : next
  }
  let count = 1
  while (used.includes(`new-${count}`)) count++
  return `new-${count}`
}

/** The rows of one session. The ones of the scenario itself are never changed. */
export function createRows(fixtures: Scenario['fixtures']) {
  const lists = new Map<string, readonly FixtureRow[]>(Object.entries(fixtures))
  // Kept after a row is gone, because a server does not give an id out twice.
  const usedIds = new Map(
    Object.entries(fixtures).map(([name, rows]) => [name, rows.map(({ id }) => id)]),
  )
  const get = (name: string) => lists.get(name) ?? []

  return {
    get,
    /** `id` may come from a path, where it is text. */
    find: (name: string, id: RowId | undefined) =>
      get(name).find((row) => String(row.id) === String(id)),
    add(name: string, fields: Fields): FixtureRow {
      const used = usedIds.get(name) ?? []
      const isFree = !used.some((id) => String(id) === String(fields.id))
      const row = { ...fields, id: isUsable(fields.id) && isFree ? fields.id : nextId(used) }
      usedIds.set(name, [...used, row.id])
      lists.set(name, [...get(name), row])
      return row
    },
    update(name: string, row: FixtureRow, fields: Fields): FixtureRow {
      const next = { ...row, ...fields, id: row.id }
      lists.set(
        name,
        get(name).map((item) => (item === row ? next : item)),
      )
      return next
    },
    remove(name: string, row: FixtureRow) {
      lists.set(
        name,
        get(name).filter((item) => item !== row),
      )
    },
    count: () => Object.fromEntries([...lists].map(([name, rows]) => [name, rows.length])),
  }
}

/** Kept the way a server would: dates become text and functions are dropped. */
export const asJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value))

/** The rows of the running scenario, for `handle`. What it changes is there for later requests. */
export type MockData = {
  /** A copy of all rows, in their order. Empty when there is no such fixture. */
  rows<Row = FixtureRow>(fixture: string): Row[]
  /** `id` may be the text from a path. */
  find<Row = FixtureRow>(fixture: string, id: RowId): Row | undefined
  /** Gives the row an id when it has none. */
  add<Row = FixtureRow>(fixture: string, fields: object): Row
  /** Changes these fields and keeps the others. Undefined when there is no such row. */
  update<Row = FixtureRow>(fixture: string, id: RowId, fields: object): Row | undefined
  /** False when there is no such row. */
  remove(fixture: string, id: RowId): boolean
}

export const toData = (rows: ReturnType<typeof createRows>) =>
  ({
    rows: (fixture) => structuredClone([...rows.get(fixture)]),
    find: (fixture, id) => structuredClone(rows.find(fixture, id)),
    add: (fixture, fields) => structuredClone(rows.add(fixture, asJson(fields) as Fields)),
    update(fixture, id, fields) {
      const row = rows.find(fixture, id)
      return row && structuredClone(rows.update(fixture, row, asJson(fields) as Fields))
    },
    remove(fixture, id) {
      const row = rows.find(fixture, id)
      if (row) rows.remove(fixture, row)
      return !!row
    },
  }) as MockData
