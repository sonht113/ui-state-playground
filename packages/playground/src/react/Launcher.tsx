import {
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type Ref,
} from 'react'

const SIDE_KEY = 'playground:side'
/** How far above its corner the button is, in pixels. */
const LIFT_KEY = 'playground:lift'
const STEP = 24
/** The button and the space around it. mount.ts keeps the same. */
const TAKEN = 66
/** A hand moves a little during a click. */
const DRAG_FROM = 5

const fit = (lift: number) => Math.round(Math.max(0, Math.min(lift, innerHeight - TAKEN)))

export type Side = 'left' | 'right'
/** Moves the panel to that corner of the window, or that many pixels above it. */
export type OnPlace = (side: Side, lift: number) => void

/** Kept for this tab only, because it depends on the screen that is tested. */
export function usePlace() {
  const [side, keepSide] = useState<Side>(() =>
    sessionStorage.getItem(SIDE_KEY) === 'left' ? 'left' : 'right',
  )
  const [lift, keepLift] = useState(() =>
    Math.max(0, Number(sessionStorage.getItem(LIFT_KEY)) || 0),
  )
  const setSide = (next: Side) => {
    keepSide(next)
    sessionStorage.setItem(SIDE_KEY, next)
  }
  const setLift = (next: number) => {
    keepLift(fit(next))
    sessionStorage.setItem(LIFT_KEY, String(fit(next)))
  }
  return { side, lift, setSide, setLift }
}

type Props = ComponentPropsWithoutRef<'button'> & {
  /** Not `ref`, which React 18 does not pass on. */
  buttonRef?: Ref<HTMLButtonElement>
  place: ReturnType<typeof usePlace>
  onPress: () => void
}

/** Can be moved along both sides of the window, off the button that has to be tested. */
export function Launcher({ buttonRef, place, onPress, ...props }: Props) {
  const { lift, setLift, setSide } = place
  const drag = useRef<{ x: number; y: number; from: number } | null>(null)
  const moved = useRef(false)

  return (
    <button
      ref={buttonRef}
      type="button"
      className="launcher"
      {...props}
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
        setLift(from + y - clientY)
        setSide(clientX < innerWidth / 2 ? 'left' : 'right')
      }}
      // Also fires when the browser takes the pointer away.
      onLostPointerCapture={() => {
        drag.current = null
      }}
      onClick={({ detail }: MouseEvent) => {
        // The end of a drag is a click too. One made with the keyboard has no detail.
        if (!moved.current || detail === 0) onPress()
      }}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === 'ArrowUp') setLift(fit(lift) + STEP)
        else if (event.key === 'ArrowDown') setLift(fit(lift) - STEP)
        else if (event.key === 'ArrowLeft') setSide('left')
        else if (event.key === 'ArrowRight') setSide('right')
        else return
        event.preventDefault()
      }}
    />
  )
}
