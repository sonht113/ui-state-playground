const PATHS = {
  close: 'M4 6l4 4 4-4',
  left: 'M9.5 4l-4 4 4 4M13 3v10',
  right: 'M6.5 4l4 4-4 4M3 3v10',
  play: 'M5 3.5v9l7-4.5z',
  edit: 'M10.5 3.5l2 2L6 12l-2.5.5L4 10z',
  share: 'M8 10V2.5M5 5.5l3-3 3 3M3 9.5v3.5h10V9.5',
  import: 'M8 2.5V10M5 7l3 3 3-3M3 9.5v3.5h10V9.5',
  more: 'M3.5 8h.01M8 8h.01M12.5 8h.01',
  copy: 'M6 6h7v7H6zM3 10V3h7',
  trash: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 8.5h6l.5-8.5',
  plus: 'M8 3.5v9M3.5 8h9',
  back: 'M9.5 4l-4 4 4 4',
  next: 'M6.5 4l4 4-4 4',
  check: 'M3.5 8.5l3 3 6-7',
  cross: 'M4.5 4.5l7 7M11.5 4.5l-7 7',
  file: 'M9 2.5H4v11h8v-8zM9 2.5v3h3',
} as const

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
