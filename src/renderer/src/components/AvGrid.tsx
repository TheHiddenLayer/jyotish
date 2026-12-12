/**
 * Aṣṭakavarga grid (plan-redesign §3.6, NORTH-STAR §6.11.3; owner U6): graha rows, then a 2 px rule and the SAV row;
 * twelve sign (or house-from-Lagna) columns and the total. Each BAV value sits on a data-ink ramp step (D27, steps 1–5)
 * with that step's own text token (`--ink-on-N`), so the figure keeps ≥ 4.5:1 in both themes. The SAV row is plain
 * figures, or, when the SAV bands are on, the chart form's own band treatment (A ink 2, B ink 1 under the hatch, C the
 * dots on the surface; the figure on a knockout of its cell's fill), so one value reads the same band in both forms
 * (U6.md §3). A column head names its sign alone (`signShort`): the two-letter abbreviation in the Latin modes, the
 * name in Devanagari, where the shared short forms set whole names beside cut ones (U6.md §1). The Lagna's column head
 * is in `--lagna`, with a 2 px `--lagna` bar the width of its label, just above the label's glyphs; on an unknown birth
 * time, when the engine leaves the Lagna open, the bar is dotted, as the chart form draws that Lagna (`lagnaVaries`), and
 * in house order every house number is the working chart's (counted from that Lagna), so each carries the varies mark,
 * its title and the words a screen reader hears after it (R-K: no noon value shown as known). A total that matches the engine's expected total carries a check symbol; a mismatch
 * reads in `--negative` with a warning symbol and the tooltip "Expected 48: data integrity error". Every total cell
 * keeps the symbol's slot, so the figures' right edges line up whether or not a symbol follows. A table without its SAV
 * row (the reduced tables) keeps the row's slot under the rule, with a note in it (`savSlot`), so the grid is the same
 * height in every state and nothing below it moves.
 *
 * A graha's row head is a toggle button for the graha selection (aria-pressed, as on Strength and Jaimini: a second
 * press clears it); the row whose prastāra is shown is marked `aria-current` (neutral), separately from the selection.
 *
 * On an unknown birth time (W14) a value is marked by its own engine key (`vy`, model/ashtakavarga `avMarks`): the
 * shared varies mark (a dotted underline; the ramp's own ink stays, so the figure keeps its contrast on its step), the
 * unknown-time title and the words a screen reader hears after it. Where the engine judges the record only as a whole,
 * the row heads take the mark (`headWhole`, "may change"), and no value does. A raw total is the table's own and is
 * never marked; a reduced row's total by its own key (`totalVy`), or under the Total head (`totalWhole`).
 *
 * Presentation only: values, totals and the expected totals all come from the engine (D24).
 */
import type { ReactNode } from 'react'
import type { DisplaySettings } from '@shared/types'
import { toNumerals, type Numerals } from '@shared/format'
import { AV_WHOLE_SR, type RampStep, type SavBand, type TotalCheck } from '../model/ashtakavarga'
import { signHeadTitle, signShort } from '../model/nameForms'
import type { LabelMode } from '../model/names'
import { Icon } from './Icon'
import { VARIES_SR, VARIES_TITLE } from './planetFacts'
import { Nm, SrText } from './ui'

export interface AvGridRow {
  id: string
  /** Row head content (graha abbreviation, or "SAV"). */
  head: ReactNode
  /** Accessible name / tooltip of the row head. */
  headTitle: string
  /** One value per sign index 0..11. */
  values: readonly number[]
  /** A BAV row: the ramp step of each value. */
  step?: (v: number) => RampStep
  /** The SAV row with its bands shown: the BPHS 72.3–5 band of each value. Neither `step` nor `band`: plain figures. */
  band?: (v: number) => SavBand
  /** The row total against the engine's expected total; null when no fixed total applies (a reduced table). */
  check: TotalCheck | null
  /** The SAV row (drawn under the 2 px rule). */
  sav?: boolean
  /** The prastāra below shows this row (neutral mark, `aria-current`). */
  current?: boolean
  /** The row's graha is the selection (the inspector's focus): the toggle is pressed and the accent marks it. */
  selected?: boolean
  onPress?: () => void
  /** Unknown birth time: the value in sign `s` is moved by its own engine key (W14). */
  vy?: (s: number) => boolean
  /** Unknown birth time: the row's total is moved by its own key (a reduced table's; a raw total never is). */
  totalVy?: boolean
  /** The engine judges the record only as a whole: the row head's "may change" tooltip, and its mark. */
  headWhole?: string
}

export function AvGrid(props: {
  rows: readonly AvGridRow[]
  /** Column order: sign indices 0..11. */
  cols: readonly number[]
  lagnaSign0: number
  /**
   * The engine leaves the Lagna open (an unknown birth time, UT-7.2): its column head's bar is dotted, as the chart form
   * beside the grid draws that Lagna (`.lagna-mark.vy`), and its tooltip says "time unknown" (W8); by house, each house
   * number is marked as varying (`HouseNumber`).
   */
  lagnaVaries?: boolean
  byHouse: boolean
  /** The labels in force: the heads' script and form (`signShort`). */
  display: Pick<DisplaySettings, 'labels'>
  mode: LabelMode
  numerals: Numerals
  label: string
  /** The total column's head. */
  totalHead?: string
  /** The engine judges the record only as a whole and the totals are not the tables' own (a reduced table): the Total
   * head's "may change" tooltip, and its mark. */
  totalWhole?: string
  /**
   * A table without a SAV row (a reduced one) keeps the row's slot, holding this note: the slot is the SAV row's height,
   * 6 px offset and 2 px rule, so the grid keeps its eight rows and its card one height in every state (U6.md §3).
   */
  savSlot?: ReactNode
  /**
   * A hover linked from the Kakṣyā Field (T-LINK): its row and its column are marked `lk` (the row head's button
   * `data-linked`). Absent, the markup is as before.
   */
  link?: { row: string | null; col: number | null }
  /** A hover on a head or a cell, for the field (a row, a column, or both; null, null on leaving the table). */
  onLink?: (row: string | null, col: number | null) => void
}): React.JSX.Element {
  const { rows, cols, lagnaSign0, byHouse, display, mode, numerals, savSlot, link, onLink } = props
  const lkRow = (id: string): boolean => link !== undefined && link.row === id
  const lkCol = (s: number): boolean => link !== undefined && link.col === s
  const lk = (id: string, s: number): string => (lkRow(id) || lkCol(s) ? ' lk' : '')
  const lagnaVaries = props.lagnaVaries === true
  const n = (v: number | string): string => toNumerals(String(v), numerals)
  const abMode: LabelMode = display.labels.script === 'hi' ? 'hi' : 'en'
  return (
    <table className="avg" aria-label={props.label} onPointerLeave={onLink ? () => onLink(null, null) : undefined}>
      <thead>
        <tr>
          <th scope="col" className="avg-corner">
            <span className="visually-hidden">Graha</span>
          </th>
          {cols.map((s, i) => {
            const lg = s === lagnaSign0
            return (
              <th
                scope="col"
                key={s}
                className={`${lg ? (lagnaVaries ? 'lg vy' : 'lg') : ''}${lkCol(s) ? ' lk' : ''}`.trim() || undefined}
                title={houseHeadTitle(signHeadTitle(s, mode, display, lg, byHouse ? n(i + 1) : undefined, lagnaVaries), byHouse && lagnaVaries)}
                onPointerEnter={onLink ? () => onLink(null, s) : undefined}
              >
                {/* The label box: the Lagna's 2 px bar sits on it, its width, just above the glyphs (not on the cell). */}
                <span className="hl">
                  {byHouse ? (
                    <>
                      <HouseNumber n={n(i + 1)} varies={lagnaVaries} />
                      <Nm mode={abMode} className="h2">
                        {signShort(s, mode, display)}
                      </Nm>
                    </>
                  ) : (
                    <Nm mode={abMode} className="h1">
                      {signShort(s, mode, display)}
                    </Nm>
                  )}
                </span>
              </th>
            )
          })}
          <th scope="col" className="avg-total" title={props.totalWhole}>
            {props.totalWhole ? (
              <span className="vy">
                {props.totalHead ?? 'Total'}
                <SrText>{AV_WHOLE_SR}</SrText>
              </span>
            ) : (
              (props.totalHead ?? 'Total')
            )}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className={`${r.sav ? 'sav' : ''}${r.current ? ' on' : ''}`.trim() || undefined}>
            <th scope="row" className={lkRow(r.id) ? 'lk' : undefined} title={r.onPress ? undefined : r.headWhole ? `${r.headTitle}. ${r.headWhole}` : r.headTitle} onPointerEnter={onLink ? () => onLink(r.id, null) : undefined}>
              {r.onPress ? (
                <button
                  type="button"
                  className="avg-row"
                  aria-pressed={r.selected === true}
                  aria-current={r.current ? 'true' : undefined}
                  title={r.headWhole ? `${r.headTitle}. ${r.headWhole}` : r.headTitle}
                  onClick={r.onPress}
                  {...(lkRow(r.id) ? { 'data-linked': '' } : {})}
                >
                  <RowHead r={r} />
                </button>
              ) : (
                <span className="avg-row">
                  <RowHead r={r} />
                </span>
              )}
            </th>
            {cols.map((s) => {
              const v = r.values[s] ?? 0
              const lg = s === lagnaSign0 ? ' lg' : ''
              const vy = r.vy?.(s) === true
              if (r.band)
                return (
                  <td key={s} className={`b${r.band(v)}${lg}${vy ? ' vy' : ''}${lk(r.id, s)}`} title={vy ? VARIES_TITLE : undefined} onPointerEnter={onLink ? () => onLink(r.id, s) : undefined}>
                    <span className="kv">{n(v)}</span>
                    {vy && <SrText>{VARIES_SR}</SrText>}
                  </td>
                )
              return (
                <td key={s} className={`${r.step ? `k${r.step(v)}` : 'pl'}${lg}${vy ? ' vy' : ''}${lk(r.id, s)}`} title={vy ? VARIES_TITLE : undefined} onPointerEnter={onLink ? () => onLink(r.id, s) : undefined}>
                  {n(v)}
                  {vy && <SrText>{VARIES_SR}</SrText>}
                </td>
              )
            })}
            <td className={`avg-total${r.check && !r.check.ok ? ' bad' : ''}`} title={r.check?.message ? n(r.check.message) : undefined}>
              {r.totalVy ? (
                <span className="t vy" title={VARIES_TITLE}>
                  {r.check ? n(r.check.total) : n(sumOf(r.values))}
                  <SrText>{VARIES_SR}</SrText>
                </span>
              ) : (
                <span className="t">{r.check ? n(r.check.total) : n(sumOf(r.values))}</span>
              )}
              {r.check?.ok === true && (
                <span className="ck ok" role="img" aria-label="matches the expected total">
                  <Icon name="check" size={12} />
                </span>
              )}
              {r.check?.ok === false && (
                <span className="ck ko" role="img" aria-label={r.check.message ? n(r.check.message) : 'data integrity error'}>
                  <Icon name="warn" size={12} />
                </span>
              )}
              {r.check === null && <span className="ck" aria-hidden="true" />}
            </td>
          </tr>
        ))}
        {savSlot !== undefined && !rows.some((r) => r.sav) && (
          <tr className="sav slot">
            <td className="avg-slot" colSpan={cols.length + 2}>
              {savSlot}
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )
}

/** A row head's content, with the "may change" mark where the engine judges the record only as a whole. */
function RowHead({ r }: { r: AvGridRow }): React.JSX.Element {
  if (!r.headWhole) return <>{r.head}</>
  return (
    <span className="vy">
      {r.head}
      <SrText>{AV_WHOLE_SR}</SrText>
    </span>
  )
}

function sumOf(xs: readonly number[]): number {
  return xs.reduce((a, b) => a + b, 0)
}

/**
 * A house number over its sign (house order). Under an unknown birth time the houses are counted from the working
 * chart's Lagna, which the birth time moves: the number carries the varies mark and the words a screen reader hears
 * after it (R-K, W14). The Aṣṭakavarga view's prastāra heads use it too.
 */
export function HouseNumber({ n, varies }: { n: string; varies: boolean }): React.JSX.Element {
  return varies ? (
    <span className="h1 vy">
      {n}
      <SrText>{VARIES_SR}</SrText>
    </span>
  ) : (
    <span className="h1">{n}</span>
  )
}

/** A column head's title, with the varies title where its house number is the working chart's (`HouseNumber`). */
export const houseHeadTitle = (title: string, varies: boolean): string => (varies ? `${title}. ${VARIES_TITLE}` : title)
