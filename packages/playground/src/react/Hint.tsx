export const HINT_LABEL = 'Làm gì để thấy'

type HintProps = { id?: string; text: string | undefined }

/** Tells the tester what to do in the app after choosing a scenario. */
export function Hint({ id, text }: HintProps) {
  if (!text) return null
  return (
    <p id={id} className="hint">
      <b>{HINT_LABEL}:</b> {text}
    </p>
  )
}
