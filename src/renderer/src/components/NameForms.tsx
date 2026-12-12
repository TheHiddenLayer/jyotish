/**
 * The graha and sign labels of the U6 views (Aṣṭakavarga, Strength, Jaimini), on the one rule of `model/nameForms.ts`:
 * in Devanagari each is written by its name, the short form in the tooltip; in the Latin label modes the abbreviation,
 * and the name after it where the row has room (docs/spec/redesign/U6.md §4b). Owner U6.
 */
import type { PointId } from '@shared/types'
import { pointAbbr, signAbbr, signName } from '../model/names'
import { grahaName, namesOnly } from '../model/nameForms'
import { useApp } from '../state'
import { Nm } from './ui'

/** `namesOnly` for the display in force. */
export function useNamesOnly(): boolean {
  const { display, mode } = useApp()
  return namesOnly(mode, display)
}

/** An abbreviation in the label script ("Su", "सू"), language-tagged (display §11.2). */
export function Ab({ children, className }: { children: string; className?: string }): React.JSX.Element {
  const { display } = useApp()
  return (
    <Nm mode={display.labels.script === 'hi' ? 'hi' : 'en'} className={className}>
      {children}
    </Nm>
  )
}

/** A graha where the Latin modes write its abbreviation alone ("Sa"); in Devanagari its name ("शनि"). */
export function GrahaShort({ p, className }: { p: PointId; className?: string }): React.JSX.Element {
  const { display, mode } = useApp()
  return namesOnly(mode, display) ? <Nm className={className}>{grahaName(p, mode)}</Nm> : <Ab className={className}>{pointAbbr(p, display)}</Ab>
}

/** A sign where the Latin modes write its abbreviation alone ("Sc"); in Devanagari its name ("वृश्चिक"). */
export function SignShort({ s, className }: { s: number; className?: string }): React.JSX.Element {
  const { display, mode } = useApp()
  return namesOnly(mode, display) ? <Nm className={className}>{signName(s, mode)}</Nm> : <Ab className={className}>{signAbbr(s, display.labels.script)}</Ab>
}

/**
 * A graha as its abbreviation then its name ("Sa Śani", "Sa Saturn"); in Devanagari the name alone ("शनि"), carrying
 * `solo` beside `nameClass`, so the view sets it in the ink and weight the abbreviation had (the row's head). `spaced`
 * puts a space between the two (running text); without it the abbreviation's own box and margin make the gap (tables).
 */
export function GrahaLabel({ p, abClass = 'gab', nameClass = 'gname', spaced }: { p: PointId; abClass?: string; nameClass?: string; spaced?: boolean }): React.JSX.Element {
  const { display, mode } = useApp()
  if (namesOnly(mode, display)) return <Nm className={`${nameClass} solo`.trim()}>{grahaName(p, mode)}</Nm>
  return (
    <>
      <Ab className={abClass}>{pointAbbr(p, display)}</Ab>
      {spaced && ' '}
      <Nm className={nameClass || undefined}>{grahaName(p, mode)}</Nm>
    </>
  )
}
