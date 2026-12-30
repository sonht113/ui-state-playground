import type { FixtureRow } from '@ui-state-playground/contracts'
import { useEffect, useRef, useState } from 'react'
import {
  checkPeople,
  generatePeople,
  LOCALES,
  LONG_NAME,
  type Locale,
  type PeopleConfig,
} from '../fixtures/people.ts'
import { Field } from './Field.tsx'
import { Fold } from './Fold.tsx'

const NUMBERS = [
  ['count', 'Số người'],
  ['withoutAvatar', 'Không có avatar'],
  ['longNames', `Tên dài (từ ${LONG_NAME} ký tự)`],
  ['seed', 'Seed'],
] as const

type GeneratorProps = {
  people: PeopleConfig
  onRows: (rows: FixtureRow[]) => void
}

/** Replaces the rows of a fixture with made-up people. */
export function Generator({ people, onRows }: GeneratorProps) {
  const [locale, setLocale] = useState<Locale>('ja')
  const [numbers, setNumbers] = useState({
    count: '50',
    withoutAvatar: '10',
    longNames: '3',
    seed: '1',
  })
  const [message, setMessage] = useState('')
  const shown = useRef(true)
  useEffect(() => {
    shown.current = true
    return () => {
      shown.current = false
    }
  }, [])

  // Blank is not zero.
  const value = (name: keyof typeof numbers) =>
    numbers[name].trim() ? Number(numbers[name]) : Number.NaN
  const options = {
    locale,
    count: value('count'),
    withoutAvatar: value('withoutAvatar'),
    longNames: value('longNames'),
    seed: value('seed'),
  }
  const errors = checkPeople(options)

  async function generate() {
    setMessage('Đang tạo…')
    try {
      const created = await generatePeople(options)
      // The editor may have been closed, or opened for another scenario.
      if (!shown.current) return
      onRows(created.map(people.toRow))
      const long = created.filter(({ name }) => name.length >= LONG_NAME).map(({ id }) => id)
      const plain = created.filter(({ avatar }) => avatar === null)
      setMessage(
        `Đã tạo ${created.length} người, ID 1–${created.length}. Không có avatar: ${plain.length}. Tên dài: ${
          long.length ? `ID ${long.slice(0, 10).join(', ')}${long.length > 10 ? '…' : ''}` : 0
        }.`,
      )
    } catch {
      setMessage('Không tạo được dữ liệu. Tải lại trang rồi thử lại.')
    }
  }

  return (
    <Fold title="Tạo người dùng giả">
      <div className="grid">
        <Field label="Ngôn ngữ của tên">
          {(props) => (
            <select
              {...props}
              value={locale}
              onChange={(event) => setLocale(event.target.value as Locale)}
            >
              {Object.entries(LOCALES).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </Field>
        {NUMBERS.map(([name, label]) => (
          <Field key={name} label={label} error={errors[name]}>
            {(props) => (
              <input
                {...props}
                inputMode="numeric"
                value={numbers[name]}
                onChange={(event) => setNumbers({ ...numbers, [name]: event.target.value })}
              />
            )}
          </Field>
        ))}
      </div>
      <p className="muted">Cùng seed và cùng lựa chọn thì luôn ra cùng dữ liệu.</p>
      <button type="button" disabled={Object.keys(errors).length > 0} onClick={generate}>
        Tạo và thay dữ liệu
      </button>
      <p role="status">{message}</p>
    </Fold>
  )
}
