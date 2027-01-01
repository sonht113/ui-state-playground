import type { Kind } from './types.ts'

const ICONS = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9.5 8h5M9.5 12h5',
  products: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  customers:
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6M18 14.9c1.9.8 3.1 2.5 3.5 5.1',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  back: 'M14 6l-6 6 6 6',
  lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
  keyboard: 'M3 7h18v10H3zM7 10.5h.01M10.3 10.5h.01M13.6 10.5h.01M17 10.5h.01M8 14h8',
  mouse: 'M12 3a5 5 0 0 1 5 5v8a5 5 0 0 1-10 0V8a5 5 0 0 1 5-5zM12 7v3.5',
  screen: 'M3 5h18v11H3zM12 16v4M8 20h8',
  headphones: 'M4 15v-2a8 8 0 0 1 16 0v2M4 15h3v5H4zM20 15h-3v5h3z',
  lamp: 'M3 6h18v3.5H3zM7 13l-1 3.5M12 13v3.5M17 13l1 3.5',
  stand: 'M5 4l4 9h10M9 13l-4 7h14',
  speaker: 'M7 3h10v18H7zM12 7.5h.01M12 17.5a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z',
  hub: 'M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3',
  mat: 'M3 6h15a3 3 0 0 1 3 3v9H6a3 3 0 0 1-3-3zM7 10h8',
} as const satisfies Record<Kind, string> & Record<string, string>

export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
)
