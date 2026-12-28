import type { Scenario, TabState } from '@team/playground-contracts'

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
  onApprove: () => void
  onReject: () => void
}

export function Proposal({ scenario, status, onApprove, onReject }: ProposalProps) {
  return (
    <section className="proposal" aria-label="Đề xuất từ Claude" aria-live="polite">
      <p>
        Claude đề xuất <b>{scenario.name}</b>: <b data-testid="proposal">{STATUS[status]}</b>
      </p>
      {status === 'pending' && (
        <>
          <Preview scenario={scenario} />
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

function Preview({ scenario }: { scenario: Scenario }) {
  return (
    <ul>
      {Object.entries(scenario.fixtures).map(([name, rows]) => (
        <li key={name}>
          Dữ liệu <code>{name}</code>: {rows.length} dòng
        </li>
      ))}
      {scenario.rules.map(({ endpoint, params, responses, afterLast }) => {
        const target = [endpoint, ...Object.entries(params ?? {}).map((pair) => pair.join('='))]
        return (
          <li key={target.join(' ')}>
            <code>{target.join(' ')}</code>:{' '}
            {responses
              .map(({ status, delayMs }) => (delayMs ? `${status} sau ${delayMs} ms` : status))
              .join(' → ')}
            {afterLast === 'block' && ', hết lượt thì chặn'}
          </li>
        )
      })}
    </ul>
  )
}
