import type { Endpoints, Scenario, ScenarioError } from '@ui-state-playground/contracts'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session } from '../session.ts'
import { readScenarioFile } from '../storage/file.ts'
import { copyOf, isSame } from '../storage/ids.ts'
import type { Library } from '../storage/library.ts'
import { describeChanges, describeHint } from './describe.ts'
import { Hint } from './Hint.tsx'
import { Name } from './Name.tsx'

const MAX_SHOWN = 10

type Loaded = { file: string } & (
  { scenario: Scenario; errors?: undefined } | { scenario?: undefined; errors: ScenarioError[] }
)

type ImportProps = {
  session: Session
  library: Library
  endpoints: Endpoints
  onDone: () => void
}

/** Shows what a file would change. Nothing is saved or run before the person says so. */
export function Import({ session, library, endpoints, onDone }: ImportProps) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const latest = useRef(0)
  useEffect(() => input.current?.focus(), [])

  async function read(file: File | undefined) {
    if (!file) return
    const turn = ++latest.current
    const result = await readScenarioFile(file, endpoints)
    if (turn !== latest.current) return
    const { name } = file
    setLoaded(
      result.ok ? { file: name, scenario: result.scenario } : { file: name, errors: result.errors },
    )
  }

  async function run(work: () => Promise<Scenario> | Scenario) {
    setBusy(true)
    const { id } = await work()
    void session.apply(id)
    onDone()
  }

  return (
    <section aria-label="Nhập file">
      <h2>Nhập file kịch bản</h2>
      <div className="field">
        <label htmlFor="import-file">File .json (tối đa 1 MiB)</label>
        <input
          ref={input}
          id="import-file"
          type="file"
          accept=".json,application/json"
          onChange={({ target }) => {
            void read(target.files?.[0])
          }}
        />
      </div>
      <div role="status">
        {loaded?.errors && (
          <div className="error">
            <p>
              <b>{loaded.file}</b> không dùng được. Kịch bản đang chạy giữ nguyên.
            </p>
            <ul>
              {loaded.errors.slice(0, MAX_SHOWN).map(({ path, message }) => (
                <li key={path + message}>
                  {path && (
                    <>
                      <code>{path}</code>:{' '}
                    </>
                  )}
                  {message}
                </li>
              ))}
            </ul>
            {loaded.errors.length > MAX_SHOWN && (
              <p>Còn {loaded.errors.length - MAX_SHOWN} lỗi khác.</p>
            )}
          </div>
        )}
        {loaded?.scenario && (
          <Changes
            running={session.store.getState().scenario}
            next={loaded.scenario}
            endpoints={endpoints}
          />
        )}
      </div>
      <div className="row">
        {loaded?.scenario && choices(loaded.scenario, { session, library, run, busy })}
        <button type="button" onClick={onDone}>
          Đóng
        </button>
      </div>
    </section>
  )
}

type Actions = {
  session: Session
  library: Library
  run: (work: () => Promise<Scenario> | Scenario) => void
  busy: boolean
}

function choices(next: Scenario, { session, library, run, busy }: Actions): ReactNode {
  const button = (label: string, work: () => Promise<Scenario> | Scenario, primary = false) => (
    <button
      type="button"
      className={primary ? 'primary' : undefined}
      disabled={busy}
      onClick={() => run(work)}
    >
      {label}
    </button>
  )
  const existing = session.find(next.id)
  if (!existing) return button('Lưu và chạy', () => library.save(next), true)
  if (isSame(existing, next)) {
    return (
      <>
        <p>Bạn đã có đúng kịch bản này, không cần lưu thêm.</p>
        {button('Chạy', () => existing, true)}
      </>
    )
  }
  return (
    <>
      <p className="note">
        Bạn đã có <b>{existing.name}</b> cùng mã <code>{next.id}</code> nhưng nội dung khác.
      </p>
      {button(
        'Lưu thành bản riêng và chạy',
        () => library.save(copyOf(next, 'imported', '(bản nhập)')),
        true,
      )}
      {!session.isPreset(next.id) &&
        button('Thay bản đang có và chạy', () => library.save(next, existing))}
    </>
  )
}

type ChangesProps = { running: Scenario; next: Scenario; endpoints: Endpoints }

function Changes({ running, next, endpoints }: ChangesProps) {
  const changes = describeChanges(running, next, endpoints)
  return (
    <div className="proposal">
      <p>
        <b>{next.name}</b> (<code>{next.id}</code>)
      </p>
      {changes.length === 0 ? (
        <p>Trả về giống hệt kịch bản đang chạy.</p>
      ) : (
        <>
          <p>So với kịch bản đang chạy:</p>
          <ul>
            {changes.map(({ name, before, after }) => (
              <li key={`${name.label} ${name.code}`}>
                <Name {...name} />:{' '}
                {after === undefined ? (
                  'bỏ đi'
                ) : before === undefined ? (
                  <>thêm {after}</>
                ) : (
                  <>
                    {before} <b>thành</b> {after}
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <Hint text={describeHint(next, endpoints)} />
    </div>
  )
}
