import {
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react'
import type { Side } from './Launcher.tsx'

type Size = { width: number; height: number }
type Axis = keyof Size

const SIZE_KEY = 'playground:size'
const DEFAULT: Size = { width: 420, height: 640 }
const MIN: Size = { width: 320, height: 280 }
/** The space around the panel, 12px on each side. styles.ts keeps the same. */
const AROUND = 24
const STEP = 24

const room = (axis: Axis) => (axis === 'width' ? innerWidth : innerHeight) - AROUND
const fit = (axis: Axis, value: number) =>
  Math.round(Math.max(Math.min(MIN[axis], room(axis)), Math.min(value, room(axis))))

function load(): Size {
  try {
    const { width, height } = JSON.parse(localStorage.getItem(SIZE_KEY) ?? '{}') as Partial<Size>
    return {
      width: Number.isFinite(width) ? Math.max(MIN.width, width!) : DEFAULT.width,
      height: Number.isFinite(height) ? Math.max(MIN.height, height!) : DEFAULT.height,
    }
  } catch {
    return DEFAULT
  }
}

/**
 * The size a person wants. A smaller window only shows less of it, so the panel is back to that
 * size once there is room again. Kept for all tabs, unlike the corner, which depends on the screen.
 */
export function useSize() {
  const [size, setSize] = useState(load)
  const change = (next: Partial<Size>) => {
    const merged = { ...size, ...next }
    setSize(merged)
    try {
      localStorage.setItem(SIZE_KEY, JSON.stringify(merged))
    } catch {
      // Storage is full or blocked: the size lasts until the page is closed.
    }
  }
  return [size, change] as const
}

type Props = {
  panel: RefObject<HTMLElement | null>
  side: Side
  size: Size
  onChange: (next: Partial<Size>) => void
}

/** The two free edges of the panel and the corner between them. The other two stay in place. */
export function Resize({ panel, side, size, onChange }: Props) {
  const drag = useRef<{ x: number; y: number; from: Size; next: Partial<Size> } | null>(null)

  const handle = (...axes: Axis[]) => ({
    // Safari would select the text of the app on the way.
    onMouseDown: (event: MouseEvent) => event.preventDefault(),
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const box = panel.current?.getBoundingClientRect()
      if (!box || event.button !== 0) return
      // Keeps the pointer when it moves over the app or a frame in it.
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { x: event.clientX, y: event.clientY, from: box, next: {} }
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (!drag.current) return
      const { x, y, from, next } = drag.current
      const moved = {
        width: side === 'right' ? x - event.clientX : event.clientX - x,
        height: y - event.clientY,
      }
      // Straight to the element: a long form should not render again for every pixel.
      for (const axis of axes) {
        next[axis] = fit(axis, from[axis] + moved[axis])
        panel.current?.style.setProperty(`--${axis}`, `${next[axis]}px`)
      }
    },
    // Also fires when the browser takes the pointer away.
    onLostPointerCapture: () => {
      const next = drag.current?.next
      drag.current = null
      if (next && Object.keys(next).length) onChange(next)
    },
    onDoubleClick: () => onChange(Object.fromEntries(axes.map((axis) => [axis, DEFAULT[axis]]))),
  })

  const edge = (axis: Axis, grow: string, shrink: string) => ({
    ...handle(axis),
    role: 'separator',
    tabIndex: 0,
    'aria-orientation': axis === 'width' ? ('vertical' as const) : ('horizontal' as const),
    'aria-valuemin': fit(axis, MIN[axis]),
    'aria-valuemax': room(axis),
    'aria-valuenow': fit(axis, size[axis]),
    onKeyDown: (event: KeyboardEvent) => {
      const now = fit(axis, size[axis])
      if (event.key === grow) onChange({ [axis]: fit(axis, now + STEP) })
      else if (event.key === shrink) onChange({ [axis]: fit(axis, now - STEP) })
      else if (event.key === 'Enter') onChange({ [axis]: DEFAULT[axis] })
      else return
      event.preventDefault()
    },
  })

  const [outward, inward] =
    side === 'right' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft']
  const hint = 'Kéo để đổi kích thước, bấm đúp để về cỡ gốc'
  return (
    <div className={`resize ${side}`}>
      <div
        className="edge top"
        aria-label="Chiều cao panel"
        title={hint}
        {...edge('height', 'ArrowUp', 'ArrowDown')}
      />
      <div
        className="edge inner"
        aria-label="Chiều rộng panel"
        title={hint}
        {...edge('width', outward, inward)}
      />
      <div className="corner" title={hint} {...handle('width', 'height')} />
    </div>
  )
}
