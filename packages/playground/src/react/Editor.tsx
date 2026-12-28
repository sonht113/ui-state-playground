import {
  type Endpoints,
  pathParams,
  SCENARIO_LIMITS,
  type Scenario,
  type ScenarioError,
} from '@ui-state-playground/contracts'
import { type Dispatch, type SetStateAction, useEffect, useMemo, useRef } from 'react'
import {
  checkForm,
  editFixture,
  fixtureForm,
  newResponse,
  newRule,
  type ResponseForm,
  type RuleForm,
  type ScenarioForm,
} from '../editor/form.ts'
import type { PeopleConfig } from '../fixtures/people.ts'
import { describeTarget, describeTurns } from './describe.ts'
import { Field } from './Field.tsx'
import { Generator } from './Generator.tsx'

type EditorProps = {
  form: ScenarioForm
  onChange: Dispatch<SetStateAction<ScenarioForm>>
  endpoints: Endpoints
  people?: PeopleConfig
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
export function Editor({ form, onChange, endpoints, people, onApply, onCancel }: EditorProps) {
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

  const setRules = (rules: RuleForm[], focus?: string) => {
    nextFocus.current = focus ?? null
    onChange((old) => ({ ...old, rules }))
  }

  const showFirstError = () => {
    const field = root.current?.querySelector<HTMLElement>('[data-form] [aria-invalid="true"]')
    const group = field?.closest('details')
    if (group) group.open = true
    field?.focus()
  }

  return (
    <section ref={root} className="editor" aria-label="Sửa kịch bản">
      <h2>Sửa kịch bản</h2>
      <p className="muted">Kịch bản đang chạy chỉ đổi khi bấm Áp dụng.</p>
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

        <h3>API trả về gì</h3>
        {form.rules.map((rule, index) => (
          <RuleEditor
            key={rule.key}
            rule={rule}
            path={`rules[${index}]`}
            errors={errors}
            endpoints={endpoints}
            fixtures={Object.keys(form.fixtures)}
            onChange={(next, focus) => setRules(replaceAt(form.rules, index, next), focus)}
            onRemove={() => setRules(removeAt(form.rules, index), 'add-rule')}
          />
        ))}
        <button
          type="button"
          data-focus="add-rule"
          disabled={form.rules.length >= SCENARIO_LIMITS.rules}
          onClick={() => {
            const rule = newRule(Object.keys(endpoints)[0] ?? '')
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
          const path = `fixtures.${name}`
          const problems = under(errors, path)
          const [first] = problems
          const where = first?.path.slice(path.length)
          const more = problems.length > 1 ? ` Còn ${problems.length - 1} lỗi khác.` : ''
          return (
            <details key={name}>
              <summary>
                <code>{name}</code>: {fixture.rows.length} dòng
                {first && <span className="field-error"> Có lỗi</span>}
              </summary>
              {people?.fixture === name && (
                <Generator people={people} onRows={(rows) => setFixture(() => fixtureForm(rows))} />
              )}
              <Field
                label={`Danh sách ${name} (JSON)`}
                error={first && `${where ? `${where}: ` : ''}${first.message}${more}`}
              >
                {(props) => (
                  <textarea
                    {...props}
                    rows={10}
                    spellCheck={false}
                    value={fixture.text}
                    onChange={({ target }) => setFixture((old) => editFixture(target.value, old))}
                  />
                )}
              </Field>
            </details>
          )
        })}
      </div>

      <div className="actions">
        {fileError && <p className="error">{fileError}</p>}
        <div className="row">
          <button
            type="button"
            className="primary"
            disabled={!result.ok}
            onClick={() => result.ok && onApply(result.scenario)}
          >
            Áp dụng
          </button>
          <button type="button" onClick={onCancel}>
            Bỏ thay đổi
          </button>
          <span role="status">{errors.length > 0 && `Còn ${errors.length} lỗi`}</span>
          {errors.some(({ path }) => path !== '' && path !== 'rules') && (
            <button type="button" onClick={showFirstError}>
              Tới lỗi đầu tiên
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

type RuleEditorProps = {
  rule: RuleForm
  path: string
  errors: readonly ScenarioError[]
  endpoints: Endpoints
  fixtures: readonly string[]
  /** `focus` names the control that gets focus next. */
  onChange: (rule: RuleForm, focus?: string) => void
  onRemove: () => void
}

function RuleEditor(props: RuleEditorProps) {
  const { rule, path, errors, endpoints, fixtures, onChange, onRemove } = props
  const { key, endpoint, params, responses, afterLast } = rule
  const names = pathParams(endpoints[endpoint]?.path ?? '')
  const target = describeTarget(endpoint, params)
  // rules[1] is also the start of rules[10].
  const broken = errors.some((error) => error.path === path || error.path.startsWith(`${path}.`))

  const move = (from: number, to: number) => {
    const moved = responses[from]
    if (!moved) return
    const next = removeAt(responses, from).toSpliced(to, 0, moved)
    // At either end the button that was pressed is disabled.
    const direction = to === 0 ? 'down' : to === next.length - 1 ? 'up' : to < from ? 'up' : 'down'
    onChange({ ...rule, responses: next }, `${direction}-${moved.key}`)
  }

  return (
    <details open={rule.isNew}>
      <summary>
        <code>{target}</code>: {describeTurns(responses)}
        {broken && <span className="field-error"> Có lỗi</span>}
      </summary>
      <Field label="API" error={messageAt(errors, path, `${path}.endpoint`)}>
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
                responses: responses.map((response) => ({ ...response, remove: null })),
              })
            }
          >
            {Object.entries(endpoints).map(([alias, { method }]) => (
              <option key={alias} value={alias}>
                {alias} ({method})
              </option>
            ))}
          </select>
        )}
      </Field>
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

      {responses.map((response, index) => (
        <fieldset key={response.key}>
          <legend>Lượt {index + 1}</legend>
          <ResponseEditor
            response={response}
            path={`${path}.responses[${index}]`}
            errors={errors}
            fixtures={fixtures}
            removeParam={endpoints[endpoint]?.method === 'DELETE' ? names.at(-1) : undefined}
            onChange={(next) => onChange({ ...rule, responses: replaceAt(responses, index, next) })}
          />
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
            <button
              type="button"
              aria-label={`Bỏ lượt ${index + 1}`}
              disabled={responses.length === 1}
              onClick={() =>
                onChange({ ...rule, responses: removeAt(responses, index) }, `add-${key}`)
              }
            >
              Bỏ lượt
            </button>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        data-focus={`add-${key}`}
        disabled={responses.length >= SCENARIO_LIMITS.responses}
        onClick={() => {
          const response = newResponse()
          onChange({ ...rule, responses: [...responses, response] }, `status-${response.key}`)
        }}
      >
        Thêm lượt
      </button>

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
      <button type="button" onClick={onRemove} aria-label={`Bỏ API ${target}`}>
        Bỏ API này
      </button>
    </details>
  )
}

type ResponseEditorProps = {
  response: ResponseForm
  path: string
  errors: readonly ScenarioError[]
  fixtures: readonly string[]
  /** Path param that names the row to remove. Only for DELETE. */
  removeParam?: string
  onChange: (response: ResponseForm) => void
}

function ResponseEditor(props: ResponseEditorProps) {
  const { response, path, errors, fixtures, removeParam, onChange } = props
  const { status, delayMs, content, body, remove } = response
  const contentError = messageAt(errors, `${path}.body`, `${path}.fixture`)
  const removeError = under(errors, `${path}.remove`)[0]?.message
  const [firstFixture] = fixtures

  return (
    <>
      <div className="grid">
        <Field label="Status" error={messageAt(errors, `${path}.status`)}>
          {(field) => (
            <input
              {...field}
              data-focus={`status-${response.key}`}
              inputMode="numeric"
              value={status}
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
      <Field label="Nội dung" error={content === 'body' ? undefined : contentError}>
        {(field) => (
          <select
            {...field}
            value={content}
            onChange={({ target }) => onChange({ ...response, content: target.value })}
          >
            <option value="none">Không có</option>
            <option value="body">JSON tự nhập</option>
            {fixtures.map((name) => (
              <option key={name} value={`fixture:${name}`}>
                Dữ liệu {name}
              </option>
            ))}
          </select>
        )}
      </Field>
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
      {removeParam && firstFixture && (
        <Field label={`Xóa dòng có ${remove?.param ?? removeParam} này khỏi`} error={removeError}>
          {(field) => (
            <select
              {...field}
              value={remove?.fixture ?? ''}
              onChange={({ target }) =>
                onChange({
                  ...response,
                  remove: target.value
                    ? { fixture: target.value, param: remove?.param ?? removeParam }
                    : null,
                })
              }
            >
              <option value="">Không xóa</option>
              {fixtures.map((name) => (
                <option key={name} value={name}>
                  Dữ liệu {name}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
    </>
  )
}
