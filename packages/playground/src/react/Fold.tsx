import type { ReactNode } from 'react'

type FoldProps = {
  title: ReactNode
  broken?: boolean
  /** Where it starts. The person can change it. */
  open?: boolean
  children: ReactNode
}

/** Keeps what few people need out of sight, but says so when something in it is wrong. */
export const Fold = ({ title, broken, open, children }: FoldProps) => (
  <details className="fold" open={open}>
    <summary>
      {title}
      {broken && <span className="field-error"> Có lỗi</span>}
    </summary>
    {children}
  </details>
)
