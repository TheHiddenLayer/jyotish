/**
 * 16 px icon set (DESIGN §7 port of prototype js/icons.js): 1.5 px stroke, round caps and joins, never font glyphs.
 * Key glyphs (⌘ ⌥ ⇧ ⌃ ↵ ⇥ ← → ↑ ↓) are drawn here too: none of them is in a bundled font's cmap (U1 fonts audit).
 */
export const ICON_PATHS = {
  home: 'M2.75 7.25 8 3l5.25 4.25V13a.5.5 0 0 1-.5.5H9.75V10h-3.5v3.5h-3a.5.5 0 0 1-.5-.5Z',
  search: 'M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM10.4 10.4l3.1 3.1',
  plus: 'M8 3.25v9.5M3.25 8h9.5',
  x: 'M4.5 4.5l7 7M11.5 4.5l-7 7',
  chevd: 'M4.75 6.5 8 9.75l3.25-3.25',
  chevr: 'M6.5 4.75 9.75 8 6.5 11.25',
  clock: 'M8 13.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM8 5v3l2 1.25',
  trash: 'M3 4.75h10M6.25 4.75v-1.5h3.5v1.5M4.5 4.75l.6 8.25h5.8l.6-8.25',
  moon: 'M12.75 9.6A5.25 5.25 0 0 1 6.4 3.25a5.25 5.25 0 1 0 6.35 6.35Z',
  grid: 'M2.75 2.75h4.5v4.5h-4.5zM8.75 2.75h4.5v4.5h-4.5zM2.75 8.75h4.5v4.5h-4.5zM8.75 8.75h4.5v4.5h-4.5z',
  layers: 'M8 2.75 2.75 5.5 8 8.25l5.25-2.75ZM2.75 8 8 10.75 13.25 8M2.75 10.5 8 13.25l5.25-2.75',
  cmd: 'M6 6V4.5A1.5 1.5 0 1 0 4.5 6H6Zm0 0h4m-4 0v4m4-4V4.5A1.5 1.5 0 1 1 11.5 6H10Zm0 0v4m0 0h1.5A1.5 1.5 0 1 1 10 11.5V10Zm0 0H6m0 0v1.5A1.5 1.5 0 1 1 4.5 10H6Z',
  cal: 'M3 4.25h10v9H3zM3 6.75h10M5.5 2.75v2.5M10.5 2.75v2.5',
  check: 'M3.5 8.5l3 3 6-6.75',
  info: 'M8 13.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM8 7.25V11M8 5v.01',
  warn: 'M8 2.75 14 13.25H2Z M8 6.5v3M8 11.25v.01',
  lock: 'M4 7.25h8v6H4zM5.75 7.25V5.5a2.25 2.25 0 0 1 4.5 0v1.75',
  user: 'M8 7.75a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3.25 13.5a4.75 4.75 0 0 1 9.5 0',
  note: 'M4 2.75h5.5l2.5 2.5v8H4zM9.5 2.75v2.5H12M6 8h4M6 10.5h3',
  north: 'M2.75 2.75h10.5v10.5H2.75zM2.75 2.75l10.5 10.5M13.25 2.75 2.75 13.25M8 2.75 13.25 8 8 13.25 2.75 8Z',
  south: 'M2.75 2.75h10.5v10.5H2.75zM2.75 5.4h10.5M2.75 10.6h10.5M5.4 2.75v10.5M10.6 2.75v10.5',
  east: 'M2.75 2.75h10.5v10.5H2.75zM6.25 2.75v10.5M9.75 2.75v10.5M2.75 6.25h10.5M2.75 9.75h10.5M2.75 2.75l3.5 3.5M13.25 2.75l-3.5 3.5M2.75 13.25l3.5-3.5M13.25 13.25l-3.5-3.5',
  timeline: 'M2.75 4.75h6M2.75 8h10.5M2.75 11.25h4M10.5 3.25v3M6.5 9.75v3',
  target: 'M8 13.25a5.25 5.25 0 1 0 0-10.5 5.25 5.25 0 0 0 0 10.5ZM8 1.75v2.5M8 11.75v2.5M1.75 8h2.5M11.75 8h2.5',
  sliders: 'M2.75 4.75h6.5M11.75 4.75h1.5M2.75 11.25h1.5M6.75 11.25h6.5M10.5 3.25v3M5.5 9.75v3',
  keyboard: 'M2.25 4.25h11.5v7.5H2.25zM4.5 6.5h.01M7 6.5h.01M9.5 6.5h.01M12 6.5h-.5M5 9.25h6',
  shield: 'M8 2.5 13 4.5v3.75c0 2.75-2.1 4.75-5 5.25-2.9-.5-5-2.5-5-5.25V4.5Z M5.75 8l1.6 1.6 2.9-3',
  hourglass: 'M4.5 2.75h7M4.5 13.25h7M5.25 2.75c0 2.75 5.5 2.5 5.5 5.25s-5.5 2.5-5.5 5.25M10.75 2.75c0 2.75-5.5 2.5-5.5 5.25s5.5 2.5 5.5 5.25',
  scale: 'M8 2.75v10.5M4.75 13.25h6.5M3 5.25h10M3 5.25 1.5 9a2 2 0 0 0 3 0ZM13 5.25 11.5 9a2 2 0 0 0 3 0Z',
  sun: 'M8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1.05 1.05M11.35 11.35l1.05 1.05M3.6 12.4l1.05-1.05M11.35 4.65l1.05-1.05',
  pencil: 'M10.25 3.25l2.5 2.5-7 7H3.25v-2.5ZM8.75 4.75l2.5 2.5',
  arrowl: 'M13 8H3M6.75 4.25 3 8l3.75 3.75',
  arrowr: 'M3 8h10M9.25 4.25 13 8l-3.75 3.75',
  arrowu: 'M8 13V3M4.25 6.75 8 3l3.75 3.75',
  arrowd: 'M8 3v10M4.25 9.25 8 13l3.75-3.75',
  enter: 'M12.75 3.5v3.75a1.5 1.5 0 0 1-1.5 1.5H3.5M6.25 6 3.5 8.75l2.75 2.75',
  shift: 'M8 2.75 13 8h-2.75v4.75h-4.5V8H3Z',
  option: 'M2.75 4.5h3l4 7h3.5M9.5 4.5h3.75',
  ctrl: 'M4.5 8.5 8 5l3.5 3.5',
  tab: 'M2.75 8h9.5M9 4.75 12.25 8 9 11.25M13.25 4v8',
} as const

export type IconName = keyof typeof ICON_PATHS

/** A 16-unit icon drawn at `size` px (16, 14 or 12 in the design), stroke 1.5 / 1.45 / 1.3. */
export function Icon({ name, size = 16, className }: { name: IconName; size?: 16 | 14 | 12 | 11 | 10; className?: string }): React.JSX.Element {
  const stroke = size >= 16 ? 1.5 : size === 14 ? 1.45 : 1.3
  return (
    <svg className={`ico${className ? ` ${className}` : ''}`} width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d={ICON_PATHS[name]} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
