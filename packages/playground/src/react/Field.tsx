import { useId, type ReactNode } from 'react'

type ControlProps = { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }

type FieldProps = {
  label: ReactNode
  error?: string
  children: (props: ControlProps) => ReactNode
}

/** A labelled control with its error right below it. */
export function Field({ label, error, children }: FieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': !!error, ...(error && { 'aria-describedby': errorId }) })}
      {error && (
        <span id={errorId} className="field-error">
          {error}
        </span>
      )}
    </div>
  )
}
