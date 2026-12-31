import {
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type Ref,
} from 'react'
import type { Side } from './Panel.tsx'

/** How far above its corner the button is, in pixels. */
const LIFT_KEY = 'playground:lift'
const STEP = 24
/** The button and the space around it. mount.ts keeps the same. */
const TAKEN = 66
/** A hand moves a little during a click. */
const DRAG_FROM = 5

const fit = (lift: number) => Math.round(Math.max(0, Math.min(lift, innerHeight - TAKEN)))

/** Kept like the corner: for this tab only, because it depends on the screen that is tested. */
export function useLift() {
  const [lift, setLift] = useState(() => Math.max(0, Number(sessionStorage.getItem(LIFT_KEY)) || 0))
  const change = (next: number) => {
    setLift(fit(next))
    sessionStorage.setItem(LIFT_KEY, String(fit(next)))
  }
  return [lift, change] as const
}

type Props = {
  ref: Ref<HTMLButtonElement>
  name: string
  lift: number
  onLift: (lift: number) => void
  onSide: (side: Side) => void
  onOpen: () => void
}

/** Opens the panel. It can be moved along both sides, off the button that has to be tested. */
export function Launcher({ ref, name, lift, onLift, onSide, onOpen }: Props) {
  const drag = useRef<{ x: number; y: number; from: number } | null>(null)
  const moved = useRef(false)

  return (
    <button
      ref={ref}
      type="button"
      className="launcher"
      aria-expanded={false}
      title="Bấm để mở. Kéo hoặc dùng phím mũi tên để dời chỗ."
      // Safari would select the text of the app on the way.
      onMouseDown={(event: MouseEvent) => event.preventDefault()}
      onPointerDown={(event: PointerEvent<HTMLElement>) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { x: event.clientX, y: event.clientY, from: fit(lift) }
        moved.current = false
      }}
      onPointerMove={({ clientX, clientY }: PointerEvent) => {
        if (!drag.current) return
        const { x, y, from } = drag.current
        if (Math.hypot(clientX - x, clientY - y) >= DRAG_FROM) moved.current = true
        if (!moved.current) return
        onLift(from + y - clientY)
        onSide(clientX < innerWidth / 2 ? 'left' : 'right')
      }}
      // Also fires when the browser takes the pointer away.
      onLostPointerCapture={() => {
        drag.current = null
      }}
      onClick={({ detail }: MouseEvent) => {
        // The end of a drag is a click too. One made with the keyboard has no detail.
        if (!moved.current || detail === 0) onOpen()
      }}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === 'ArrowUp') onLift(fit(lift) + STEP)
        else if (event.key === 'ArrowDown') onLift(fit(lift) - STEP)
        else if (event.key === 'ArrowLeft') onSide('left')
        else if (event.key === 'ArrowRight') onSide('right')
        else return
        event.preventDefault()
      }}
    >
      <span className="badge">Dữ liệu giả</span>
      <span>{name}</span>
    </button>
  )
}
