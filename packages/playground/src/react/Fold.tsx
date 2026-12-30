import type { ReactNode } from 'react'

type FoldProps = { title: ReactNode; broken?: boolean; children: ReactNode }

/** Keeps what few people need out of sight, but says so when something in it is wrong. */
export const Fold = ({ title, broken, children }: FoldProps) => (
  <details className="fold">
    <summary>
      {title}
      {broken && <span className="field-error"> Có lỗi</span>}
    </summary>
    {children}
  </details>
)
