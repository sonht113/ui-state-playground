import type { Scenario } from '@ui-state-playground/contracts'
import { declarationFor, nameOfPage, type PageApis } from '../pages.ts'
import type { Session } from '../session.ts'
import { originOf } from '../storage/variants.ts'
import { CopyText } from './CopyText.tsx'
import { Fold } from './Fold.tsx'
import { Icon } from './Icon.tsx'
import { Situations } from './Situations.tsx'

/** With more of them, the scenarios below would be out of sight. */
const MAX_SHOWN = 3

type ForPageProps = {
  session: Session
  running: Scenario
  page: string
  apis: PageApis
  /** What a situation for this API may be limited to. */
  limitsOf: (alias: string) => readonly string[]
  onImport: () => void
}

/**
 * Situations for the APIs of the open page. A click tries one without saving it, and another click
 * goes back.
 */
export function ForPage({ session, running, page, apis, limitsOf, onImport }: ForPageProps) {
  const { api, endpoints } = session
  const { called, likely, undeclared } = apis
  const source = originOf(running, session.find, Object.keys(endpoints))

  const choices = (alias: string) => (
    <Situations
      key={alias}
      session={session}
      source={source}
      alias={alias}
      limits={limitsOf(alias)}
      isOn={(_, { id }) => running.id === id}
      undo={`Bấm để về “${source.name}”`}
      onPick={(_, made, wasOn) => (wasOn ? session.apply(source.id) : session.tryOut(made))}
    />
  )

  return (
    <div role="group" aria-label="Cho màn hình này" className="page">
      <h2>
        Cho màn hình này <code title={page}>{nameOfPage(page)}</code>
      </h2>
      {called.slice(0, MAX_SHOWN).map(choices)}
      {called.length > MAX_SHOWN && (
        <Fold title={`API khác của màn hình này (${called.length - MAX_SHOWN})`}>
          {called.slice(MAX_SHOWN).map(choices)}
        </Fold>
      )}
      {!called.length && !undeclared.length && (
        <p className="muted small">
          Chưa thấy API nào của riêng màn hình này. Dữ liệu đang hiện có thể còn lại từ lần mở
          trước, bấm <b>Chạy lại</b> để Playground nhận ra.
        </p>
      )}
      {likely.length > 0 && (
        <Fold title="Thêm, sửa, xóa có thể có ở đây" open={!called.length}>
          {likely.map(choices)}
        </Fold>
      )}
      {undeclared.length > 0 && (
        <div className="note">
          <p>
            {undeclared.length} API của màn hình này chưa khai báo nên app nhận lỗi 501. Nhập file
            API của dev thì panel tự trả lời được.
          </p>
          <button type="button" onClick={onImport}>
            <Icon name="import" />
            Nhập file API
          </button>
          <Fold title="Dev muốn khai báo trong code">
            <CopyText label="khai báo API" text={declarationFor(undeclared, api.prefix)} />
          </Fold>
        </div>
      )}
    </div>
  )
}
