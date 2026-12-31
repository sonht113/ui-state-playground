import { useLayoutEffect } from 'react'
import { turn } from '../browser/power.ts'
import { Launcher, usePlace, type OnPlace } from './Launcher.tsx'
import { OPEN_KEY } from './Panel.tsx'

/** All there is while the app uses the real API. */
export function Off({ onPlace }: { onPlace: OnPlace }) {
  const place = usePlace()
  const { side, lift } = place
  useLayoutEffect(() => onPlace(side, lift), [side, lift, onPlace])

  return (
    <Launcher
      place={place}
      role="switch"
      aria-checked={false}
      title="Bật dữ liệu giả trong tab này. Trang sẽ tải lại. Kéo hoặc dùng phím mũi tên để dời chỗ."
      onPress={() => {
        // The next thing to do is to choose a scenario.
        sessionStorage.setItem(OPEN_KEY, '1')
        turn(true)
      }}
    >
      <span className="badge">Dữ liệu giả</span>
      <span aria-hidden="true">Đang tắt</span>
    </Launcher>
  )
}

/** Says why there is nothing to test. The app itself is not shown then. */
export function Failure({ reason, onPlace }: { reason: string; onPlace: OnPlace }) {
  useLayoutEffect(() => onPlace('right', 0), [onPlace])
  return (
    <aside aria-label="Playground" className="panel failure">
      <h2>Không bật được dữ liệu giả</h2>
      <p>{reason}</p>
      <p className="muted">App dừng lại để không gọi nhầm API thật.</p>
      <button type="button" onClick={() => turn(false)}>
        Dùng API thật
      </button>
    </aside>
  )
}
