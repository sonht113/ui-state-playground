import { useRef, useState } from 'react'
import { Icon } from './Icon.tsx'

/** Text to paste elsewhere. Without clipboard access it is selected instead. */
export function CopyText({ label, text }: { label: string; text: string }) {
  const box = useRef<HTMLPreElement>(null)
  const [done, setDone] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setDone('Đã sao chép')
    } catch {
      if (box.current) getSelection()?.selectAllChildren(box.current)
      setDone('Bấm Ctrl+C hoặc ⌘C')
    }
    setTimeout(() => setDone(''), 2500)
  }

  return (
    <div className="copy">
      <pre ref={box}>{text}</pre>
      <button type="button" aria-label={`Sao chép ${label}`} onClick={copy}>
        <Icon name="copy" />
        <span role="status">{done || 'Sao chép'}</span>
      </button>
    </div>
  )
}
