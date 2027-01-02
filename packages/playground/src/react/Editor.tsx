import {
  changeOf,
  NETWORK_ERROR,
  NO_BODY_STATUSES,
  pathParams,
  SCENARIO_LIMITS,
  type ChangeKind,
  type FixtureRow,
  type Method,
  type Scenario,
  type ScenarioError,
} from '@ui-state-playground/contracts'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import {
  checkForm,
  editFixture,
  fixtureForm,
  listFor,
  newResponse,
  newRule,
  type FixtureForm,
  type ResponseForm,
  type RuleForm,
  type ScenarioForm,
} from '../editor/form.ts'
import { fullNameOf } from '../endpoints.ts'
import type { ApiEndpoint } from '../engine/engine.ts'
import type { PeopleConfig } from '../fixtures/people.ts'
import { fromQueryText } from '../limits.ts'
import { describeApi, describeTurns } from './describe.ts'
import { Field } from './Field.tsx'
import { Fold } from './Fold.tsx'
import { Generator } from './Generator.tsx'
import { HINT_LABEL } from './Hint.tsx'
import { Name } from './Name.tsx'
import { isTable, Rows } from './Rows.tsx'

type EditorProps = {
  form: ScenarioForm
  /** The form as it was opened. */
  initial: ScenarioForm
  onChange: Dispatch<SetStateAction<ScenarioForm>>
  endpoints: Record<string, ApiEndpoint>
  people?: PeopleConfig
  /** A row the app itself uses for that list. */
  sampleRow: (fixture: string) => FixtureRow | undefined
  /** A scenario that does not exist yet. */
  isNew: boolean
  onApply: (scenario: Scenario) => void
  onCancel: () => void
}

const replaceAt = <T,>(items: readonly T[], index: number, item: T) =>
  items.map((old, at) => (at === index ? item : old))
const removeAt = <T,>(items: readonly T[], index: number) => items.filter((_, at) => at !== index)

const messageAt = (errors: readonly ScenarioError[], ...paths: string[]) =>
  errors.find(({ path }) => paths.includes(path))?.message
const under = (errors: readonly ScenarioError[], path: string) =>
  errors.filter((error) => error.path.startsWith(path))

/** Edits a copy. The running scenario stays as it is until the whole copy is valid and applied. */
export function Editor(props: EditorProps) {
  const { form, initial, onChange, endpoints, people, sampleRow, isNew, onApply, onCancel } = props
  const title = isNew ? 'Soạn kịch bản mới' : 'Sửa kịch bản'
  const submit = isNew ? 'Tạo và chạy' : 'Áp dụng'
  const root = useRef<HTMLElement>(null)
  const result = useMemo(() => checkForm(form, endpoints), [form, endpoints])
  const errors = result.ok ? [] : result.errors
  const fileError = messageAt(errors, '', 'rules')

  // Adding, moving and removing change what has focus, so it is placed again afterwards.
  const nextFocus = useRef<string | null>(null)
  useEffect(() => {
    if (!nextFocus.current) return
    root.current?.querySelector<HTMLElement>(`[data-focus="${nextFocus.current}"]`)?.focus()
    nextFocus.current = null
  })

  // Holds the form it was asked about, so changing something takes the question away.
  const [askedAbout, setAskedAbout] = useState<ScenarioForm | null>(null)
  const asking = askedAbout === form
  const cancel = () => {
    if (JSON.stringify(form) === JSON.stringify(initial)) return onCancel()
    nextFocus.current = 'keep-editing'
    setAskedAbout(form)
  }

  const setRules = (rules: RuleForm[], focus?: string) => {
    nextFocus.current = focus ?? null
    onChange((old) => ({ ...old, rules }))
  }

  const showFirstError = () => {
    const field = root.current?.querySelector<HTMLElement>(
      '[data-form] :is([aria-invalid="true"], [data-invalid])',
    )
    for (let at = field?.closest('details'); at; at = at.parentElement?.closest('details')) {
      at.open = true
    }
    field?.focus()
  }

  return (
    <section ref={root} className="editor" aria-label={title}>
      <h2>{title}</h2>
      <p className="muted">App chỉ đổi khi bấm {submit}.</p>
      <div data-form>
        <Field label="Tên kịch bản" error={messageAt(errors, 'name')}>
          {(props) => (
            <input
              {...props}
              data-focus="name"
              value={form.name}
              onChange={({ target }) => onChange((old) => ({ ...old, name: target.value }))}
            />
          )}
        </Field>
        <Field label={`${HINT_LABEL} (không bắt buộc)`} error={messageAt(errors, 'hint')}>
          {(props) => (
            <textarea
              {...props}
              className="prose"
              rows={2}
              placeholder="Ví dụ: Bấm Xóa ở dòng đầu tiên"
              value={form.hint}
              onChange={({ target }) => onChange((old) => ({ ...old, hint: target.value }))}
            />
          )}
        </Field>

        <h3>API trả về gì</h3>
        {form.rules.map((rule, index) => (
          <RuleEditor
            key={rule.key}
            rule={rule}
            path={`rules[${index}]`}
            errors={errors}
            endpoints={endpoints}
            fixtures={Object.keys(form.fixtures)}
            list={listFor(form, endpoints, rule.endpoint)}
            onChange={(next, focus) => setRules(replaceAt(form.rules, index, next), focus)}
            onRemove={() => setRules(removeAt(form.rules, index), 'add-rule')}
          />
        ))}
        <button
          type="button"
          data-focus="add-rule"
          disabled={form.rules.length >= SCENARIO_LIMITS.rules}
          onClick={() => {
            const aliases = Object.keys(endpoints)
            // Another rule for the same API is wrong until it is limited to something.
            const free = aliases.find((alias) => form.rules.every((old) => old.endpoint !== alias))
            const rule = newRule(free ?? aliases[0] ?? '')
            setRules([...form.rules, rule], `rule-${rule.key}`)
          }}
        >
          Thêm API
        </button>

        <h3>Dữ liệu</h3>
        {Object.entries(form.fixtures).map(([name, fixture]) => {
          const setFixture = (update: (old: typeof fixture) => typeof fixture) =>
            onChange((old) => {
              const current = old.fixtures[name]
              if (!current) return old
              return { ...old, fixtures: { ...old.fixtures, [name]: update(current) } }
            })
          return (
            <FixtureEditor
              key={name}
              name={name}
              fixture={fixture}
              errors={under(errors, `fixtures.${name}`)}
              people={people?.fixture === name ? people : undefined}
              sample={sampleRow(name)}
              onChange={setFixture}
            />
          )
        })}
      </div>

      <div className="actions">
        {fileError && !asking && <p className="error">{fileError}</p>}
        {asking ? (
          <div role="group" aria-label="Bỏ thay đổi">
            <p>Bỏ hết những gì bạn vừa sửa? Không lấy lại được.</p>
            <div className="row">
              <button type="button" className="primary danger" onClick={onCancel}>
                Bỏ hết
              </button>
              <button
                type="button"
                data-focus="keep-editing"
                onClick={() => {
                  nextFocus.current = 'cancel'
                  setAskedAbout(null)
                }}
              >
                Sửa tiếp
              </button>
            </div>
          </div>
        ) : (
          <div className="row">
            <button
              type="button"
              className="primary"
              disabled={!result.ok}
              onClick={() => result.ok && onApply(result.scenario)}
            >
              {submit}
            </button>
            <button type="button" data-focus="cancel" onClick={cancel}>
              {isNew ? 'Hủy' : 'Bỏ thay đổi'}
            </button>
            <span role="status">{errors.length > 0 && `Còn ${errors.length} lỗi`}</span>
            {errors.some(({ path }) => path !== '' && path !== 'rules') && (
              <button type="button" onClick={showFirstError}>
                Tới lỗi đầu tiên
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

type FixtureEditorProps = {
  name: string
  fixture: FixtureForm
  errors: readonly ScenarioError[]
  people?: PeopleConfig
  sample?: FixtureRow
  onChange: (update: (old: FixtureForm) => FixtureForm) => void
}

function FixtureEditor({ name, fixture, errors, people, sample, onChange }: FixtureEditorProps) {
  const [wantsJson, setWantsJson] = useState(false)
  const path = `fixtures.${name}`
  const [first] = errors
  const where = first?.path.slice(path.length)
  const more = errors.length > 1 ? ` Còn ${errors.length - 1} lỗi khác.` : ''
  const message = first && `${where ? `${where}: ` : ''}${first.message}${more}`
  const { rows } = fixture
  // Text that is not a list yet can only be repaired as text.
  const unreadable = first?.path === path && fixture.text !== fixtureForm(rows).text
  const table = !unreadable && isTable(rows) ? rows : null
  const json = wantsJson || !table

  return (
    <details>
      <summary>
        <code>{name}</code>: {rows.length} dòng
        {first && <span className="field-error"> Có lỗi</span>}
      </summary>
      {/* Not a fieldset, which would draw a box. */}
      <div className="row chips" role="group" aria-label={`Cách sửa ${name}`}>
        <button
          type="button"
          aria-pressed={!json}
          disabled={!table}
          onClick={() => setWantsJson(false)}
        >
          Bảng
        </button>
        <button type="button" aria-pressed={json} onClick={() => setWantsJson(true)}>
          JSON
        </button>
      </div>
      {json ? (
        <Field label={`Danh sách ${name} (JSON)`} error={message}>
          {(props) => (
            <textarea
              {...props}
              rows={10}
              spellCheck={false}
              value={fixture.text}
              onChange={({ target }) => {
                setWantsJson(true)
                onChange((old) => editFixture(target.value, old))
              }}
            />
          )}
        </Field>
      ) : (
        <>
          {message && (
            <p className="field-error" data-invalid tabIndex={-1}>
              {message}
            </p>
          )}
          <Rows
            name={name}
            rows={table ?? []}
            sample={sample}
            isWrong={(index, column) =>
              errors.some((error) => error.path === `${path}[${index}].${column}`)
            }
            onChange={(next) => onChange(() => fixtureForm(next))}
          />
        </>
      )}
      {people && <Generator people={people} onRows={(made) => onChange(() => fixtureForm(made))} />}
    </details>
  )
}

type RuleEditorProps = {
  rule: RuleForm
  path: string
  errors: readonly ScenarioError[]
  endpoints: Record<string, ApiEndpoint>
  fixtures: readonly string[]
  /** The one this API most likely works on. */
  list?: string
  /** `focus` names the control that gets focus next. */
  onChange: (rule: RuleForm, focus?: string) => void
  onRemove: () => void
}

function RuleEditor(props: RuleEditorProps) {
  const { rule, path, errors, endpoints, fixtures, list, onChange, onRemove } = props
  const { key, endpoint, params, query, responses, afterLast } = rule
  const api = endpoints[endpoint]
  const names = pathParams(api?.path ?? '')
  const name = describeApi(endpoints, endpoint, { params, query: fromQueryText(query) })
  // rules[1] is also the start of rules[10].
  const broken = errors.some((error) => error.path === path || error.path.startsWith(`${path}.`))
  const inApi = messageAt(errors, path, `${path}.endpoint`)

  const move = (from: number, to: number) => {
    const moved = responses[from]
    if (!moved) return
    const next = removeAt(responses, from).toSpliced(to, 0, moved)
    // At either end the button that was pressed is disabled.
    const direction = to === 0 ? 'down' : to === next.length - 1 ? 'up' : to < from ? 'up' : 'down'
    onChange({ ...rule, responses: next }, `${direction}-${moved.key}`)
  }

  // Chosen once, when the rule is added.
  const choice = (
    <Field label="API" error={inApi}>
      {(field) => (
        <select
          {...field}
          data-focus={`rule-${key}`}
          value={endpoint}
          onChange={({ target }) =>
            onChange({
              ...rule,
              endpoint: target.value,
              // They belong to the path of the API that was left.
              params: {},
              query: '',
              responses: responses.map((response) => ({ ...response, change: null })),
            })
          }
        >
          {Object.entries(endpoints).map(([alias, { method }]) => (
            <option key={alias} value={alias}>
              {fullNameOf(endpoints, alias)} – {method}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
  const remove = (
    <button type="button" onClick={onRemove} aria-label={`Bỏ API ${name.code}`}>
      Bỏ API này
    </button>
  )

  return (
    <details open={rule.isNew}>
      <summary>
        <Name {...name} />: {describeTurns(responses)}
        {broken && <span className="field-error"> Có lỗi</span>}
      </summary>
      {rule.isNew && choice}
      {responses.map((response, index) => (
        <fieldset key={response.key}>
          <legend>Lượt {index + 1}</legend>
          <ResponseEditor
            response={response}
            path={`${path}.responses[${index}]`}
            errors={errors}
            fixtures={fixtures}
            list={list}
            hasNext={index < responses.length - 1}
            method={api?.method}
            kind={api && !api.handle ? changeOf(api, endpoints) : undefined}
            isWork={!!api?.handle}
            rowParam={names.at(-1)}
            drop={
              responses.length > 1 && (
                <button
                  type="button"
                  className="drop"
                  aria-label={`Bỏ lượt ${index + 1}`}
                  onClick={() =>
                    onChange({ ...rule, responses: removeAt(responses, index) }, `add-${key}`)
                  }
                >
                  Bỏ lượt
                </button>
              )
            }
            moves={
              responses.length > 1 && (
                <div className="row">
                  <button
                    type="button"
                    data-focus={`up-${response.key}`}
                    aria-label={`Đưa lượt ${index + 1} lên trước`}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    Lên
                  </button>
                  <button
                    type="button"
                    data-focus={`down-${response.key}`}
                    aria-label={`Đưa lượt ${index + 1} xuống sau`}
                    disabled={index === responses.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    Xuống
                  </button>
                </div>
              )
            }
            onChange={(next) => onChange({ ...rule, responses: replaceAt(responses, index, next) })}
          />
        </fieldset>
      ))}
      <div className="row">
        <button
          type="button"
          data-focus={`add-${key}`}
          disabled={responses.length >= SCENARIO_LIMITS.responses}
          onClick={() => {
            const response = newResponse()
            onChange({ ...rule, responses: [...responses, response] }, `turn-${response.key}`)
          }}
        >
          Thêm lượt
        </button>
        {responses.length === 1 && <span className="muted small">để lần gọi sau trả về khác</span>}
      </div>

      <Fold
        title="Nâng cao"
        broken={
          !!under(errors, `${path}.params`).length ||
          !!under(errors, `${path}.query`).length ||
          (!rule.isNew && !!inApi)
        }
      >
        {!rule.isNew && choice}
        {names.map((name) => (
          <Field
            key={name}
            label={`Chỉ khi ${name} là (để trống: mọi ${name})`}
            error={messageAt(errors, `${path}.params.${name}`)}
          >
            {(field) => (
              <input
                {...field}
                value={params[name] ?? ''}
                onChange={({ target }) =>
                  onChange({ ...rule, params: { ...params, [name]: target.value } })
                }
              />
            )}
          </Field>
        ))}
        <Field
          label="Chỉ khi query có (để trống: mọi lần gọi)"
          error={under(errors, `${path}.query`)[0]?.message}
        >
          {(field) => (
            <input
              {...field}
              placeholder="page=2"
              value={query}
              onChange={({ target }) => onChange({ ...rule, query: target.value })}
            />
          )}
        </Field>
        <Field label="Khi hết lượt">
          {(field) => (
            <select
              {...field}
              value={afterLast}
              onChange={({ target }) =>
                onChange({ ...rule, afterLast: target.value as RuleForm['afterLast'] })
              }
            >
              <option value="repeatLast">Lặp lại lượt cuối</option>
              <option value="block">Chặn và báo 501</option>
            </select>
          )}
        </Field>
        {!rule.isNew && remove}
      </Fold>
      {rule.isNew && remove}
    </details>
  )
}

const SLOW_MS = 3000
const FAILURES = [
  ['500', 'Lỗi 500', 'SERVER_ERROR'],
  ['403', 'Không có quyền 403', 'FORBIDDEN'],
  ['404', 'Không tìm thấy 404', 'NOT_FOUND'],
] as const

const CHANGES = {
  add: { about: () => 'Thêm dòng mới vào', none: 'Không thêm' },
  update: { about: (param: string) => `Sửa dòng có ${param} này trong`, none: 'Không sửa' },
  remove: { about: (param: string) => `Xóa dòng có ${param} này khỏi`, none: 'Không xóa' },
}

type ResponseEditorProps = {
  response: ResponseForm
  path: string
  errors: readonly ScenarioError[]
  fixtures: readonly string[]
  list?: string
  /** Another turn comes after this one. */
  hasNext: boolean
  method?: Method
  /** What a success usually does to the rows. */
  kind?: ChangeKind
  /** Code in the config answers and changes the rows by itself. */
  isWork: boolean
  /** Path param that names the row a request is about. */
  rowParam?: string
  /** Button that removes this turn. */
  drop: ReactNode
  /** Buttons that change the order of the turns. */
  moves: ReactNode
  onChange: (response: ResponseForm) => void
}

function ResponseEditor(props: ResponseEditorProps) {
  const { response, path, errors, fixtures, list, hasNext, method, isWork, rowParam } = props
  const { drop, moves, onChange } = props
  const { status, delayMs, untilAction, content, body, change } = response
  const kind = change?.kind ?? props.kind
  const contentError = messageAt(errors, `${path}.body`, `${path}.fixture`)
  // Without a param in the path nothing says which row it is.
  const canChange = list !== undefined && (kind === 'add' || (kind && rowParam !== undefined))
  const returnsRow = change && kind !== 'remove' && !NO_BODY_STATUSES.includes(Number(status))

  const slow = Number(delayMs) >= SLOW_MS
  const offline = status === NETWORK_ERROR
  const success = () => ({
    status: method === 'DELETE' ? '204' : method === 'POST' ? '201' : '200',
    content: method === 'GET' && list && !isWork ? `fixture:${list}` : 'none',
    change: canChange && kind ? (change ?? { kind, fixture: list, param: rowParam }) : null,
  })

  return (
    <>
      {/* Not a fieldset, which would draw a box. */}
      <div className="row chips" role="group" aria-label="Chọn nhanh">
        <button
          type="button"
          data-focus={`turn-${response.key}`}
          aria-pressed={/^2\d\d$/.test(status)}
          onClick={() => onChange({ ...response, ...success() })}
        >
          Thành công
        </button>
        {FAILURES.map(([code, label, name]) => (
          <button
            key={code}
            type="button"
            aria-pressed={status === code}
            onClick={() =>
              onChange({
                ...response,
                status: code,
                content: 'body',
                body: JSON.stringify({ code: name }, null, 2),
                change: null,
              })
            }
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={offline}
          onClick={() =>
            onChange({ ...response, status: NETWORK_ERROR, content: 'none', change: null })
          }
        >
          Mất mạng
        </button>
        <button
          type="button"
          aria-pressed={slow}
          onClick={() => onChange({ ...response, delayMs: slow ? '0' : String(SLOW_MS) })}
        >
          Chậm 3 giây
        </button>
        {hasNext && (
          <button
            type="button"
            title="App tự gọi lại bao nhiêu lần vẫn nhận lượt này, tới khi bạn bấm hoặc gõ gì đó trong app."
            aria-pressed={untilAction}
            onClick={() => onChange({ ...response, untilAction: !untilAction })}
          >
            Giữ tới khi thử lại
          </button>
        )}
      </div>
      {drop}
      <Fold
        title={`Chi tiết: ${describeTurns([response])}`}
        broken={under(errors, `${path}.`).length > 0}
      >
        <div className="grid">
          <Field label="Status" error={messageAt(errors, `${path}.status`)}>
            {(field) => (
              <input
                {...field}
                inputMode="numeric"
                placeholder="Không có"
                value={offline ? '' : status}
                onChange={({ target }) => onChange({ ...response, status: target.value })}
              />
            )}
          </Field>
          <Field label="Chờ (ms)" error={messageAt(errors, `${path}.delayMs`)}>
            {(field) => (
              <input
                {...field}
                inputMode="numeric"
                value={delayMs}
                onChange={({ target }) => onChange({ ...response, delayMs: target.value })}
              />
            )}
          </Field>
        </div>
        {!offline && (
          <Field label="Nội dung" error={content === 'body' ? undefined : contentError}>
            {(field) => (
              <select
                {...field}
                value={content}
                onChange={({ target }) => onChange({ ...response, content: target.value })}
              >
                <option value="none">
                  {returnsRow ? 'Dòng vừa lưu' : isWork ? 'Theo code của app' : 'Không có'}
                </option>
                <option value="body">JSON tự nhập</option>
                {fixtures.map((name) => (
                  <option key={name} value={`fixture:${name}`}>
                    Dữ liệu {name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        {content === 'body' && (
          <Field label="JSON trả về" error={contentError}>
            {(field) => (
              <textarea
                {...field}
                rows={4}
                spellCheck={false}
                value={body}
                onChange={({ target }) => onChange({ ...response, body: target.value })}
              />
            )}
          </Field>
        )}
        {canChange && kind && (
          <Field
            label={CHANGES[kind].about(change?.param ?? rowParam ?? '')}
            error={under(errors, `${path}.${kind}`)[0]?.message}
          >
            {(field) => (
              <select
                {...field}
                value={change?.fixture ?? ''}
                onChange={({ target }) =>
                  onChange({
                    ...response,
                    change: target.value
                      ? { kind, fixture: target.value, param: change?.param ?? rowParam }
                      : null,
                  })
                }
              >
                <option value="">{CHANGES[kind].none}</option>
                {fixtures.map((name) => (
                  <option key={name} value={name}>
                    Dữ liệu {name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        {moves}
      </Fold>
    </>
  )
}
