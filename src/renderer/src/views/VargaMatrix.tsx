/**
 * The Vargas matrix (DESIGN §5 Vargas, `M`): ten rows (the Lagna and the nine grahas) by the sixteen vargas, then the
 * Ṣoḍaśavarga Viṃśopaka. A cell is the sign's abbreviation and the exalted / debilitated arrow, outlined when the sign is
 * the point's D1 sign. The first column and the header stay in view while the table scrolls. One Tab stop: the arrow
 * keys move between sign cells, Home / End go to the row's ends, Enter or Space open that varga enlarged; a cell that
 * takes focus (a click, or the view moving focus in after `M`) becomes the Tab stop.
 *
 * The table always fits its canvas: under a narrow container (zoomed to 200 %) a cell stacks the arrow under the sign.
 * Every sign and flag is the engine's (model/vargaView); nothing is computed here. Numbers follow the Numerals setting.
 * On an unknown-time chart each fact of a cell the birth time decides is marked on its own and read as varying: an open
 * sign is grey over a dotted underline (its arrow grey with it); an open outline (whether the sign is the D1 sign, the
 * engine's comparison over the day, the Same-sign card's hollow mark) is a dotted ring in place of the solid one, on a
 * fixed sign whether or not the working moment's sign is the D1 sign, and on an open sign wherever its ring is drawn
 * (vargaView `outlineVaries`: a ring is a fact the day can undo); an open arrow on a fixed sign is grey over a dotted
 * rule of its own. Every such mark is the shared varies mark (ruling W16): its dotted rule or ring and the unknown-time
 * title (`VARIES_TITLE`), the sign's, the ring's, the arrow's and the Viṃśopaka score's alike.
 */
import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { toNumerals } from '@shared/format'
import type { ChartResult, VargaKey } from '@shared/types'
import { Icon } from '../components/Icon'
import { VARIES_SR, VARIES_TITLE } from '../components/planetFacts'
import { pointAbbr, signAbbr, signEnglish } from '../model/names'
import { VARGA_NAMES, vargaTitle } from '../model/vargaNames'
import { matrixRows, pointWord, SAME_SIGN_VARGAS, VIMSHOPAKA_SCHEMES, type MatrixCell } from '../model/vargaView'
import { useApp } from '../state'

/**
 * A cell in words, each open fact said where it is named (ruling W8: a fact the birth time decides is marked where it is
 * stated, and only that fact): `Cancer, sign varies with birth time`; `Cancer, exalted (varies with birth time)`;
 * `Cancer, same sign as D1 (varies with birth time)`; `Leo, whether it is the D1 sign varies with birth time`; an open
 * sign under a dotted ring, `Gemini, sign varies with birth time, same sign as D1 (varies with birth time)`.
 */
function cellWords(cell: MatrixCell, sign: string): string {
  const open = ' (varies with birth time)'
  // no arrow drawn while the D1 arrow may be (inside the exaltation sign, `arrowVaries`): the words still say it
  const arrow = cell.arrow === 'up' ? `, exalted${cell.arrowVaries ? open : ''}` : cell.arrow === 'down' ? `, debilitated${cell.arrowVaries ? open : ''}` : cell.arrowVaries ? ', whether it is exalted varies with birth time' : ''
  const same = cell.sameAsD1 ? `, same sign as D1${cell.outlineVaries ? open : ''}` : cell.outlineVaries ? ', whether it is the D1 sign varies with birth time' : ''
  return `${sign}${cell.signVaries ? ', sign varies with birth time' : ''}${arrow}${same}`
}

/**
 * The key's sentence for a dotted ring (Wave 2A residue round 2, QA: the Matrix's own marks had no key, and the note
 * above the view named the Grid's “Same sign as D1” card instead). Shown under the table only where a ring is dotted.
 */
const DOTTED_OUTLINE_KEY = 'Dotted outline: whether the sign is the D1 sign varies with birth time.'

/** The scheme of the matrix's last column: the Ṣoḍaśavarga, as matrixRows scores it. */
const MATRIX_SCHEME = VIMSHOPAKA_SCHEMES.find((x) => x.id === 'shodasavarga') ?? { id: 'shodasavarga', name: 'Ṣoḍaśavarga', count: SAME_SIGN_VARGAS.length }

export function VargaMatrix({ chart, onOpen }: { chart: ChartResult; onOpen: (v: VargaKey) => void }): React.JSX.Element {
  const { display } = useApp()
  const rows = useMemo(() => matrixRows(chart, display), [chart, display])
  const [at, setAt] = useState<{ r: number; c: number }>({ r: 0, c: 0 })
  const tableRef = useRef<HTMLTableElement>(null)
  const cols = SAME_SIGN_VARGAS.length
  const script = display.labels.script
  // the key names the dotted ring only where one is drawn (ruling W9: a note never points at a mark that is not there)
  const dottedOutline = rows.some((r) => r.cells.some((c) => c.outlineVaries))

  const move = (r: number, c: number): void => {
    const nr = Math.max(0, Math.min(rows.length - 1, r))
    const nc = Math.max(0, Math.min(cols - 1, c))
    setAt({ r: nr, c: nc })
    tableRef.current?.querySelector<HTMLElement>(`[data-rc="${nr}-${nc}"]`)?.focus()
  }
  const onKey = (e: KeyboardEvent<HTMLTableElement>): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const { r, c } = at
    let handled = true
    if (e.key === 'ArrowRight') move(r, c + 1)
    else if (e.key === 'ArrowLeft') move(r, c - 1)
    else if (e.key === 'ArrowDown') move(r + 1, c)
    else if (e.key === 'ArrowUp') move(r - 1, c)
    else if (e.key === 'Home') move(e.shiftKey ? 0 : r, 0)
    else if (e.key === 'End') move(e.shiftKey ? rows.length - 1 : r, cols - 1)
    else if (e.key === 'Enter' || e.key === ' ') {
      const v = SAME_SIGN_VARGAS[c]
      if (v && chart.vargas.charts[v]) onOpen(v)
    } else handled = false
    if (handled) e.preventDefault()
  }

  return (
    <section className="vg-sec vmatrix-wrap" aria-label="Every varga sign" data-layout-part="matrix">
      <table className="vmatrix" role="grid" aria-label="Every varga sign: rows are the Lagna and the grahas, columns the sixteen vargas" ref={tableRef} onKeyDown={onKey}>
        <thead>
          <tr>
            <th scope="col" className="vm-corner">
              <span className="visually-hidden">Point</span>
            </th>
            {SAME_SIGN_VARGAS.map((v) => (
              <th key={v} scope="col" title={vargaTitle(v)}>
                <span className="vm-k">{v}</span>
                <span className="visually-hidden" lang="sa-Latn">
                  {` ${VARGA_NAMES[v]}`}
                </span>
              </th>
            ))}
            {/* the column is always the Ṣoḍaśavarga score (vargaView matrixRows), whatever scheme the Viṃśopaka bala
                section below shows: its subtitle names the scheme in the grid card's words, not only its title (Wave 2A
                close: “Viṃśopaka / of 20” stood over 11.92 while the section below read Ṣaḍvarga 12.80) */}
            <th scope="col" className="vm-vim" title={`Viṃśopaka, ${MATRIX_SCHEME.name}, of 20`}>
              <span className="vm-k" lang="sa-Latn">
                Viṃśopaka
              </span>
              <span className="vm-n">
                <span>{toNumerals(String(MATRIX_SCHEME.count), display.format.numerals)} vargas</span>
                <span className="vm-sep"> · </span>
                <span>of {toNumerals('20', display.format.numerals)}</span>
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={row.point}>
              <th scope="row" className={row.point === 'As' ? 'lg' : undefined}>
                <span aria-hidden="true">{pointAbbr(row.point, display)}</span>
                <span className="visually-hidden">{pointWord(row.point)}</span>
              </th>
              {row.cells.map((cell, c) => {
                const on = at.r === r && at.c === c
                const sign = cell.sign
                const label = sign === null ? `${pointWord(row.point)} in ${cell.varga}: not charted` : `${pointWord(row.point)} in ${cell.varga}: ${cellWords(cell, signEnglish(sign))}`
                return (
                  <td
                    key={cell.varga}
                    data-rc={`${r}-${c}`}
                    data-varga={cell.varga}
                    className={`vm-c${cell.sameAsD1 ? ' same' : ''}${cell.signVaries ? ' varies' : ''}${cell.outlineVaries ? ' ovar' : ''}${cell.arrowVaries ? ' avar' : ''}`}
                    tabIndex={on ? 0 : -1}
                    aria-label={label}
                    onClick={() => setAt({ r, c })}
                    onFocus={() => {
                      if (!on) setAt({ r, c })
                    }}
                    onDoubleClick={() => onOpen(cell.varga)}
                  >
                    {/* a varga the engine did not chart: a dash, never a blank cell (ruling W15); its label says it */}
                    <span aria-hidden="true">
                      {/* a sign the birth time decides is the shared varies mark (`.vy`, W16), whose depth base.css sets
                          once (0.42em under a Devanagari sign, W18); a dotted ring is the same mark on the sign's box, so
                          the box carries the unknown-time title for either (W16: no dotted mark without its title) */}
                      <span
                        className={`vm-s${cell.signVaries ? ' vy' : ''}`}
                        lang={sign !== null && script === 'hi' ? 'sa-Deva' : undefined}
                        title={cell.signVaries || cell.outlineVaries ? VARIES_TITLE : undefined}
                      >
                        {sign === null ? '—' : signAbbr(sign, script)}
                      </span>
                      {cell.arrow &&
                        (cell.arrowVaries ? (
                          // the open arrow's dotted rule with its title; the wrapper draws no box (`display: contents`),
                          // so the arrow stays the cell grid's third column
                          <span className="vm-at" title={VARIES_TITLE}>
                            <Icon name={cell.arrow === 'up' ? 'arrowu' : 'arrowd'} size={10} className={`vm-arrow ${cell.arrow}`} />
                          </span>
                        ) : (
                          <Icon name={cell.arrow === 'up' ? 'arrowu' : 'arrowd'} size={10} className={`vm-arrow ${cell.arrow}`} />
                        ))}
                    </span>
                  </td>
                )
              })}
              <td className="num vm-vim">
                {row.vimshopaka !== null ? (
                  row.vimshopakaVaries ? (
                    // the shared varies mark (W16), as the Viṃśopaka bala table below writes the same score: grey over a
                    // dotted underline, the unknown-time title, said to vary
                    <span className="vg-varies vy" title={VARIES_TITLE}>
                      {toNumerals(row.vimshopaka, display.format.numerals)}
                      <span className="visually-hidden">{VARIES_SR}</span>
                    </span>
                  ) : (
                    toNumerals(row.vimshopaka, display.format.numerals)
                  )
                ) : (
                  // the Lagna, and the nodes unless Settings scores them: a dash, never an empty cell
                  <span className="vm-none" title="not scored">
                    <span aria-hidden="true">—</span>
                    <span className="visually-hidden">not scored</span>
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="vg-note">
        {`Outlined: the sign is the point’s D1 sign.${dottedOutline ? ` ${DOTTED_OUTLINE_KEY}` : ''} Arrows: exalted or debilitated in that varga. Enter opens the varga of the focused cell.`}
      </p>
    </section>
  )
}
