import type { Endpoints, Scenario, ScenarioError } from '@ui-state-playground/contracts'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session } from '../session.ts'
import { readAnyFile, type AnyFile } from '../storage/file.ts'
import type { Files } from '../storage/files.ts'
import { copyOf, isSame } from '../storage/ids.ts'
import type { Library } from '../storage/library.ts'
import { ApiFiles, ApiPreview } from './ApiPreview.tsx'
import { CasesPreview } from './CasesPreview.tsx'
import { describeChanges, describeHint } from './describe.ts'
import { Hint } from './Hint.tsx'
import { Icon } from './Icon.tsx'
import { Name } from './Name.tsx'

const MAX_SHOWN = 10

type Loaded = AnyFile & { file: string }

type ImportProps = {
  session: Session
  library: Library
  files: Files
  onDone: () => void
  /** Test cases were saved. */
  onCases: () => void
}

/** Shows what a file would change. Nothing is saved or run before the person says so. */
export function Import({ session, library, files, onDone, onCases }: ImportProps) {
  const { endpoints } = session
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const latest = useRef(0)
  useEffect(() => input.current?.focus(), [])

  async function read(file: File | undefined) {
    if (!file) return
    const turn = ++latest.current
    const result = await readAnyFile(file, endpoints, files.read)
    if (turn === latest.current) setLoaded({ ...result, file: file.name })
  }

  async function run(work: () => Promise<Scenario> | Scenario) {
    setBusy(true)
    const { id } = await work()
    void session.apply(id)
    onDone()
  }

  return (
    <section aria-label="Nhập file">
      <h2>Nhập file</h2>
      <div className="drop-zone">
        <Icon name="file" />
        <label htmlFor="import-file">
          <b>Kéo file vào đây hoặc bấm để chọn</b>
          <span className="muted small">File .json hoặc .md</span>
        </label>
        {/* Over the whole box, so the browser itself takes a file that is dropped. */}
        <input
          ref={input}
          id="import-file"
          type="file"
          accept=".json,.md,.txt,.csv,.tsv,application/json,text/markdown,text/plain,text/csv"
          onChange={({ target }) => {
            void read(target.files?.[0])
          }}
        />
      </div>
      {!loaded && (
        <ul className="kinds">
          <li>
            <b>File API</b> dev gửi (OpenAPI, Swagger): panel tự trả dữ liệu mẫu cho mọi API.
          </li>
          <li>
            <b>Kịch bản</b> người khác chia sẻ.
          </li>
          <li>
            <b>Test case</b> đã chuyển sang Markdown.
          </li>
        </ul>
      )}
      <div role="status">
        {loaded && (
          <p className="small muted">
            Đã đọc <b>{loaded.file}</b>
          </p>
        )}
        {loaded?.kind === 'errors' && <Problems file={loaded.file} errors={loaded.errors} />}
        {loaded?.kind === 'scenario' && (
          <Changes
            running={session.store.getState().scenario}
            next={loaded.scenario}
            endpoints={endpoints}
          />
        )}
      </div>
      {loaded?.kind === 'api' && (
        <ApiPreview
          key={loaded.file}
          spec={loaded.spec}
          content={loaded.content}
          session={session}
          files={files}
          onClose={onDone}
        />
      )}
      {loaded?.kind === 'cases' && (
        <CasesPreview
          parsed={loaded.parsed}
          session={session}
          files={files}
          onSaved={onCases}
          onClose={onDone}
        />
      )}
      {(!loaded || loaded.kind === 'errors' || loaded.kind === 'scenario') && (
        <div className="row">
          {loaded?.kind === 'scenario' && choices(loaded.scenario, { session, library, run, busy })}
          <button type="button" onClick={onDone}>
            Đóng
          </button>
        </div>
      )}
      {!loaded && <ApiFiles files={files} />}
    </section>
  )
}

function Problems({ file, errors }: { file: string; errors: readonly ScenarioError[] }) {
  return (
    <div className="error">
      <p>
        <b>{file}</b> không dùng được. Kịch bản đang chạy giữ nguyên.
      </p>
      <ul>
        {errors.slice(0, MAX_SHOWN).map(({ path, message }) => (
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
      {errors.length > MAX_SHOWN && <p>Còn {errors.length - MAX_SHOWN} lỗi khác.</p>}
      {errors.some(({ path }) => path.endsWith('.endpoint')) && (
        <p>
          Kịch bản này dùng API mà app chưa biết. Nếu người gửi có nhập file API thì xin file đó và
          nhập trước.
        </p>
      )}
    </div>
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
