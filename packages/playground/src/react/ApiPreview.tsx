import type { Scenario } from '@ui-state-playground/contracts'
import { useState } from 'react'
import { useStore } from 'zustand'
import { leaveNotice } from '../browser/notice.ts'
import { aliasOfCall } from '../cases/compile.ts'
import type { Session } from '../session.ts'
import type { Spec } from '../spec/openapi.ts'
import type { Files } from '../storage/files.ts'
import { Fold } from './Fold.tsx'

type ApiPreviewProps = {
  spec: Spec
  content: unknown
  session: Session
  files: Files
  onClose: () => void
}

/** What an API file changes for the person. It is used after the page is loaded again. */
export function ApiPreview({ spec, content, session, files, onClose }: ApiPreviewProps) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const { drafts } = useStore(session.store)
  const { cases } = useStore(files.store)
  const changes = files.compare(spec)
  const { prefix } = session.api
  const { size } = spec.apis
  const nameOf = (shape: string) =>
    spec.apis.get(shape)?.label ??
    changes?.old.apis.get(shape)?.label ??
    shape.replace(` ${prefix}`, ' /')
  const vague = [...spec.apis].filter(([, { isVague }]) => isVague).map(([shape]) => shape)

  const gone = (changes?.removed ?? [])
    .filter((shape) => !files.isDeclared(shape))
    .flatMap((shape) => aliasOfCall(shape, session.endpoints, prefix) ?? [])
  const usesGone = ({ rules }: Scenario) => rules.some(({ endpoint }) => gone.includes(endpoint))
  const broken = [
    ...drafts.filter(usesGone).map(({ name }) => name),
    ...cases
      .filter(({ apis, edit }) =>
        (edit.apis ?? apis)?.some(({ call }) =>
          gone.includes(aliasOfCall(call, session.endpoints, prefix) ?? ''),
        ),
      )
      .map(({ code, title }) => code || title),
  ]

  async function save() {
    setBusy(true)
    try {
      await files.saveApi(content, spec)
      leaveNotice(`Đang dùng file “${spec.name}”, ${size} API. App nhận dữ liệu mẫu theo file này.`)
      location.reload()
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <>
      <div className="proposal" role="group" aria-label="File API">
        <p>
          <b>{spec.name}</b>
          {spec.version && <span className="muted"> bản {spec.version}</span>}
        </p>
        <p className="counts">
          <span className="tag good">{size} API</span>
          {changes && (
            <>
              <span className="tag">{changes.added.length} mới</span>
              <span className="tag">{changes.changed.length} đổi</span>
              <span className={`tag ${changes.removed.length ? 'bad' : ''}`}>
                {changes.removed.length} bị bỏ
              </span>
            </>
          )}
        </p>
        {changes ? (
          <p>
            Thay cho bản đang dùng
            {changes.old.version && changes.old.version !== spec.version
              ? ` (${changes.old.version})`
              : ''}
            .
          </p>
        ) : (
          <p>Panel sẽ tự trả dữ liệu mẫu cho các API này. API dev đã khai báo thì giữ nguyên.</p>
        )}
        {changes &&
          (
            [
              ['API mới', changes.added],
              ['API đổi nội dung trả về', changes.changed],
              ['API bị bỏ', changes.removed],
            ] as const
          ).map(
            ([title, shapes]) =>
              shapes.length > 0 && <Names key={title} {...{ title, shapes, nameOf }} />,
          )}
        {vague.length > 0 && (
          <Names
            title="API không ghi kiểu trả về, dữ liệu sẽ rỗng"
            shapes={vague}
            nameOf={nameOf}
          />
        )}
        {spec.outside > 0 && (
          <p className="muted small">
            Bỏ qua {spec.outside} API nằm ngoài <code>{prefix}</code>.
          </p>
        )}
      </div>
      {broken.length > 0 && (
        <p className="note">
          Sẽ không chạy được vì dùng API bị bỏ: {broken.slice(0, 5).join(', ')}
          {broken.length > 5 && ` và ${broken.length - 5} cái khác`}.
        </p>
      )}
      {failed && (
        <p role="alert" className="error">
          Trình duyệt không cho lưu file. Thử cửa sổ thường thay vì ẩn danh, hoặc nhờ dev đưa file
          vào <code>api.openapi</code> trong config.
        </p>
      )}
      <div className="row">
        <button type="button" className="primary" disabled={busy} onClick={save}>
          {changes ? 'Thay và tải lại trang' : 'Lưu và tải lại trang'}
        </button>
        <button type="button" onClick={onClose}>
          Đóng
        </button>
      </div>
    </>
  )
}

type NamesProps = { title: string; shapes: readonly string[]; nameOf: (shape: string) => string }

const Names = ({ title, shapes, nameOf }: NamesProps) => (
  <Fold title={`${title} (${shapes.length})`}>
    <ul className="small">
      {shapes.map((shape) => (
        <li key={shape} title={shape}>
          {nameOf(shape)}
        </li>
      ))}
    </ul>
  </Fold>
)

const day = new Intl.DateTimeFormat('vi', { dateStyle: 'short', timeStyle: 'short' })

/** The files in use, with a way to stop using one that a person added. */
export function ApiFiles({ files }: { files: Files }) {
  const [asking, setAsking] = useState<string | null>(null)
  const items = [
    // One that made the app fail is in both lists.
    ...files.apiFiles
      .filter(({ spec }) => !files.unusable.some(({ name }) => name === spec.name))
      .map(({ spec: { name, version, apis }, at }) => ({
        name,
        isAdded: at !== undefined,
        problem: undefined,
        about: [
          version && `bản ${version}`,
          `${apis.size} API`,
          at ? day.format(at) : 'có sẵn trong app',
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    ...files.unusable.map(({ name, message }) => ({
      name,
      isAdded: true,
      problem: message,
      about: 'Đang bị bỏ qua',
    })),
  ]
  if (!items.length) return null
  return (
    <div role="group" aria-label="File API đang dùng">
      <h2>File API đang dùng</h2>
      <ul className="list compact">
        {items.map(({ name, isAdded, problem, about }) => (
          <li key={name}>
            <div className="line">
              <span className="name">
                {name}
                <span className="about">{about}</span>
                {problem && <span className="field-error">{problem}</span>}
              </span>
              {isAdded && (
                <button
                  type="button"
                  aria-expanded={asking === name}
                  onClick={() => setAsking(asking === name ? null : name)}
                >
                  Gỡ
                </button>
              )}
            </div>
            {asking === name && (
              <div className="ask">
                <p>Gỡ file này? App sẽ nhận lỗi 501 ở API mà chỉ file này có.</p>
                <div className="row">
                  <button
                    type="button"
                    className="primary danger"
                    onClick={async () => {
                      await files.removeApi(name)
                      location.reload()
                    }}
                  >
                    Gỡ và tải lại trang
                  </button>
                  <button type="button" onClick={() => setAsking(null)}>
                    Giữ lại
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
