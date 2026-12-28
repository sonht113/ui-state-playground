import type { FixtureRow } from '@ui-state-playground/contracts'
import { useRef, useState } from 'react'
import { Icon } from './Icon.tsx'

const PAGE = 50

type Row = Record<string, unknown>
type Kind = 'string' | 'number' | 'boolean'

const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Whether every row can be shown as one line of the table. */
export const isTable = (rows: readonly unknown[]): rows is readonly Row[] => rows.every(isRow)

/** A copy of the row with an id that is still free. */
export function nextRow(rows: readonly Row[], from: Row): Row {
  const ids = rows.map(({ id }) => id)
  if (typeof from.id === 'number') {
    return { ...from, id: Math.max(0, ...ids.filter((id) => typeof id === 'number')) + 1 }
  }
  let count = rows.length + 1
  while (ids.includes(`new-${count}`)) count++
  return { ...from, id: `new-${count}` }
}

type RowsProps = {
  name: string
  rows: readonly Row[]
  /** Shape of a new row while the list is empty. */
  sample?: FixtureRow
  /** Row and column with an error. */
  isWrong: (index: number, column: string) => boolean
  onChange: (rows: readonly Row[]) => void
}

/** Edits plain values. Lists and objects inside a row are only shown, JSON edits those. */
export function Rows({ name, rows, sample, isWrong, onChange }: RowsProps) {
  const [shown, setShown] = useState(PAGE)
  const add = useRef<HTMLButtonElement>(null)
  // A number that was cleared is null, but has to become a number again.
  const kinds = useRef(new Map<string, Kind>())
  for (const row of rows) {
    for (const [column, value] of Object.entries(row)) {
      const kind = typeof value
      if (kinds.current.has(column)) continue
      if (kind === 'string' || kind === 'number' || kind === 'boolean') {
        kinds.current.set(column, kind)
      }
    }
  }
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))]
  const from = rows.at(-1) ?? (sample as Row | undefined)

  return (
    <>
      {rows.length === 0 ? (
        <p className="muted">
          Danh sách đang rỗng.{!from && ' Chuyển sang JSON để thêm dòng đầu tiên.'}
        </p>
      ) : (
        <div className="sheet">
          <table aria-label={`Bảng ${name}`}>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column}>{column}</th>
                ))}
                <th aria-label="Xóa dòng" />
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, shown).map((row, index) => (
                // Ids can be edited, so the position is the only stable key.
                // biome-ignore lint/suspicious/noArrayIndexKey: see above.
                <tr key={index}>
                  {columns.map((column) => (
                    <td key={column}>
                      <Cell
                        label={`${column}, dòng ${index + 1}`}
                        value={row[column]}
                        kind={kinds.current.get(column) ?? 'string'}
                        wrong={isWrong(index, column)}
                        onChange={(value) =>
                          onChange(rows.with(index, { ...row, [column]: value }))
                        }
                      />
                    </td>
                  ))}
                  <td>
                    <button
                      type="button"
                      className="square"
                      aria-label={`Xóa dòng ${index + 1}`}
                      title="Xóa dòng"
                      onClick={() => {
                        onChange(rows.toSpliced(index, 1))
                        add.current?.focus()
                      }}
                    >
                      <Icon name="trash" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="row">
        <button
          ref={add}
          type="button"
          disabled={!from}
          onClick={() => {
            if (!from) return
            onChange([...rows, nextRow(rows, from)])
            setShown((old) => Math.max(old, rows.length + 1))
          }}
        >
          <Icon name="plus" />
          Thêm dòng
        </button>
        {rows.length > shown && (
          <button type="button" onClick={() => setShown(shown + PAGE)}>
            Hiện thêm ({shown}/{rows.length})
          </button>
        )}
      </div>
    </>
  )
}

type CellProps = {
  label: string
  value: unknown
  kind: Kind
  wrong: boolean
  onChange: (value: string | number | boolean | null) => void
}

function Cell({ label, value, kind, wrong, onChange }: CellProps) {
  // A one-line input would drop the line breaks.
  if ((typeof value === 'object' && value !== null) || /[\r\n]/.test(String(value))) {
    return (
      <span className="muted" title="Sửa phần này bằng JSON">
        {typeof value === 'string' ? `${value.split(/[\r\n]/)[0]}…` : '{…}'}
      </span>
    )
  }
  const type = value === null || value === undefined ? kind : typeof value
  const field = { 'aria-label': label, 'aria-invalid': wrong }
  if (type === 'boolean') {
    return (
      <input
        {...field}
        type="checkbox"
        checked={value === true}
        onChange={({ target }) => onChange(target.checked)}
      />
    )
  }
  if (type === 'number') {
    return (
      <input
        {...field}
        type="number"
        step="any"
        value={typeof value === 'number' ? value : ''}
        placeholder="null"
        onChange={({ target }) => onChange(target.value === '' ? null : Number(target.value))}
      />
    )
  }
  return (
    <input
      {...field}
      value={typeof value === 'string' ? value : ''}
      placeholder={value === null ? 'null' : value === undefined ? 'không có' : ''}
      onChange={({ target }) => onChange(target.value)}
    />
  )
}
