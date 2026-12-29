export type NameProps = { label?: string; code: string }

/** What people call it, then what scenario files call it. */
export function Name({ label, code }: NameProps) {
  if (!label) return <code>{code}</code>
  return (
    <>
      {label} <code className="muted">{code}</code>
    </>
  )
}
