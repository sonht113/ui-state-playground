import type { Endpoints, Scenario, TabState } from '@ui-state-playground/contracts'
import { describeApi, describeTurns } from './describe.ts'
import { Name } from './Name.tsx'

type Status = NonNullable<TabState['proposal']>['status']

const STATUS: Record<Status, string> = {
  pending: 'đang chờ bạn quyết định',
  applying: 'đang áp dụng…',
  applied: 'đã áp dụng',
  applied_unused:
    'đã đổi, nhưng màn hình này không dùng dữ liệu đó. Mở màn hình có dùng để xem kết quả.',
  replaced: 'đã bị thay bằng kịch bản khác',
  rejected: 'đã từ chối',
  expired: 'đã hết hạn',
  cancelled: 'đã hủy do mất kết nối',
  failed: 'áp dụng không thành công',
}

type ProposalProps = {
  scenario: Scenario
  status: Status
  endpoints: Endpoints
  onApprove: () => void
  onReject: () => void
}

export function Proposal({ scenario, status, endpoints, onApprove, onReject }: ProposalProps) {
  return (
    <section className="proposal" aria-label="Đề xuất từ Claude" aria-live="polite">
      <p>
        Claude đề xuất <b>{scenario.name}</b>: <b data-testid="proposal">{STATUS[status]}</b>
      </p>
      {status === 'pending' && (
        <>
          <Preview scenario={scenario} endpoints={endpoints} />
          <div className="row">
            <button type="button" className="primary" onClick={onApprove}>
              Xác nhận
            </button>
            <button type="button" onClick={onReject}>
              Từ chối
            </button>
          </div>
        </>
      )}
    </section>
  )
}

function Preview({ scenario, endpoints }: Pick<ProposalProps, 'scenario' | 'endpoints'>) {
  return (
    <ul>
      {Object.entries(scenario.fixtures).map(([name, rows]) => (
        <li key={name}>
          <Name label="Dữ liệu" code={name} />: {rows.length} dòng
        </li>
      ))}
      {scenario.rules.map((rule) => {
        const { endpoint, responses, afterLast } = rule
        const name = describeApi(endpoints, endpoint, rule)
        return (
          <li key={name.code}>
            <Name {...name} />: {describeTurns(responses)}
            {afterLast === 'block' && ', hết lượt thì chặn'}
          </li>
        )
      })}
    </ul>
  )
}
