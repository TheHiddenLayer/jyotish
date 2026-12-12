/**
 * The Varga Strata card (INSTRUMENTS T1-04; docs/spec/redesign/IN-strata.md): the Vargas view's third layout. The
 * engine's Viṃśopaka contributions for one varga set (a Viṃśopaka scheme) as strata (strata/layout.ts) in the kit's
 * card and measured mount, the set control in the title row (a MORPH between sets), one Tab stop over the cells
 * (strata/keys.ts), and the links: a cell's graha is the tab's focus object and the app's hovered graha, shared with
 * the Viṃśopaka bala table below. The set (one per tab, the table's too) and the cell cursor are kept per tab
 * (kit/bus.ts, R-Q). A failed check withholds the drawing.
 */
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type SVGProps } from 'react'
import type { ChartResult, PlanetId, VargaKey, VimshopakaScheme } from '@shared/types'
import { Segmented } from '../../components/ui'
import { VIMSHOPAKA_SCHEMES } from '../../model/vargaView'
import { useApp, useSelection } from '../../state'
import { instrumentView, setView, useInstrumentView, type InstrumentView } from '../kit/bus'
import { firstFailure } from '../kit/checks'
import { noonScan } from '../kit/format'
import { handleInstrumentKey } from '../kit/keys'
import { kitMeasure } from '../kit/measure'
import { layerTween, lerp, type MotionLayer, type Tween } from '../kit/motion'
import type { HitTarget, Scene } from '../kit/scene'
import { InstrumentCard } from '../ui/InstrumentCard'
import { MeasuredMount, type Size } from '../ui/MeasuredMount'
import { Withheld } from '../ui/Withheld'
import { strataKeys, type Cell } from './keys'
import { drawingName, gradingTag, isScheme, layoutStrata, morphColumns, morphFrame, spokenLines, STRATA_ID, strataData, strataState, type StrataData, type StrataState } from './layout'
import './inspector'

/**
 * The card's least width: the card the app gives at 1280 × 800, the inspector docked and the canvas's scroll bar taken
 * (body 897 px, S = 705, and its 16 px sides; IN-strata §1).
 */
export const STRATA_MIN_W = 929

/** The set control's short names (the full name and count in each title). */
const SHORT: Readonly<Record<VimshopakaScheme, string>> = { shadvarga: 'Ṣaḍ', saptavarga: 'Sapta', dasavarga: 'Daśa', shodasavarga: 'Ṣoḍaśa' }

/** The cursor's cell from its stored key (`Ju:D9`): the graha's row and the varga's column, else the first of each. */
function cellOf(d: StrataData, ref: string | undefined): Cell {
  const [g, v] = (ref ?? '').split(':')
  return { r: Math.max(0, d.rows.findIndex((x) => x.graha === g)), c: Math.max(0, d.columns.findIndex((x) => x.varga === v)) }
}

const keyOf = (d: StrataData, at: Cell): string => `${d.rows[at.r]?.graha ?? ''}:${d.columns[at.c]?.varga ?? ''}`

export interface StrataProps {
  chart: ChartResult
  /** The chart tab (`tab-<n>`) the view is in, for the per-tab state; null outside a tab. */
  tabId: string | null
  /** Opens a varga enlarged (the Grid's dialog). */
  onOpen: (v: VargaKey) => void
}

export function Strata({ chart, tabId, onOpen }: StrataProps): React.JSX.Element {
  const { display, mode } = useApp()
  const { selection, hover, select, setHover } = useSelection()
  const view = useInstrumentView(tabId, STRATA_ID)
  const stored: VimshopakaScheme = isScheme(view.mode) ? view.mode : 'shodasavarga'
  const write = useCallback(
    (patch: { mode?: string; reference?: string }) => {
      if (tabId !== null) setView(tabId, STRATA_ID, patch)
    },
    [tabId],
  )
  // The set a MORPH reached, committed as card state with its settle so that one render draws the set's cold scene and
  // empties the motion layer; that render's layout effect writes it to the tab's bus before the frame is painted
  // (IN-strata §6: a bus write from the frame renders apart from the settle). It stands for the bus record it was
  // reached over (`over`), so the bus's next record, this write's or anyone's, supersedes it.
  const [reached, setReached] = useState<{ set: VimshopakaScheme; over: InstrumentView } | null>(null)
  const pending = reached !== null && reached.over === view ? reached.set : null
  const scheme = pending ?? stored
  useLayoutEffect(() => {
    if (pending !== null) write({ mode: pending })
  }, [pending, write])
  const d = useMemo(() => strataData(chart, scheme, display, mode), [chart, scheme, display, mode])
  const failed = firstFailure(d.checks)
  const at = cellOf(d, view.reference)
  const cursor = keyOf(d, at)
  const focus = selection?.kind === 'graha' ? (selection.code as PlanetId) : null
  const linked = hover?.kind === 'graha' ? (hover.code as PlanetId) : null
  // the hovered cell's column, washed while its graha is the hovered one
  const [hoverAt, setHoverAt] = useState<VargaKey | null>(null)
  const hoverCol = linked ? hoverAt : null
  const st: StrataState = useMemo(() => ({ focus, linked, hoverCol }), [focus, linked, hoverCol])
  const card = useRef<HTMLDivElement>(null)
  const motion = useRef<MotionLayer>(null)
  const box = useRef<Size | null>(null)
  const morph = useRef<Tween<number> | null>(null)
  // a set written to the bus by anything but the MORPH (the table's control) cancels a MORPH under way (IN-strata §6)
  useLayoutEffect(
    () => () => {
      morph.current?.cancel()
      morph.current = null
    },
    [stored],
  )
  const noon = useMemo(() => noonScan(chart, undefined, display.labels.script, mode), [chart, display.labels.script, mode])

  const layout = useCallback((b: Size): Scene => layoutStrata(d, b, kitMeasure), [d])
  const state = useCallback((base: Scene): Scene => strataState(base, d, st, kitMeasure), [d, st])

  const graha = (h: HitTarget): PlanetId => h.data?.graha as PlanetId
  const choose = (p: PlanetId): void => {
    if (focus !== p) select({ kind: 'graha', code: p })
  }
  const focusCell = (key: string): void => {
    card.current?.querySelector<SVGElement>(`[data-hit="${key}"]`)?.focus()
  }
  const hitProps = (h: HitTarget): SVGProps<SVGRectElement> => {
    const p = graha(h)
    return {
      tabIndex: h.key === cursor ? 0 : -1,
      ...(p === linked ? { 'data-linked': '' } : {}),
      ...(p === focus ? { 'data-selected': '' } : {}),
      onClick: () => {
        if (h.key !== cursor) write({ reference: h.key })
        choose(p)
      },
      onFocus: () => {
        if (h.key !== cursor) write({ reference: h.key })
        choose(p)
      },
      onMouseEnter: () => {
        setHoverAt(h.data?.varga as VargaKey)
        setHover({ kind: 'graha', code: p })
      },
      onMouseLeave: () => {
        setHoverAt(null)
        setHover(null)
      },
    }
  }
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>): void => {
    const row = d.rows[at.r]
    const col = d.columns[at.c]
    if (!row || !col) return
    handleInstrumentKey(
      e,
      strataKeys({
        at,
        rows: d.rows.length,
        cols: d.columns.length,
        move: (to) => focusCell(keyOf(d, to)),
        open: () => {
          choose(row.graha)
          onOpen(col.varga)
        },
        select: () => choose(row.graha),
      }),
      display.ui.singleKeyShortcuts,
    )
  }

  // A set change: a MORPH from the set on screen to the new one over --dur-morph (IN-strata §6), committed as the per-tab
  // mode at its end; at once where nothing is drawn yet, where a check fails on either side, or under reduced motion
  // (the tween's 0 ms). A change during a MORPH starts again from the set last committed.
  const changeScheme = (next: VimshopakaScheme): void => {
    if (next === scheme) return
    morph.current?.cancel()
    morph.current = null
    const layer = motion.current
    const b = box.current
    const to = strataData(chart, next, display, mode)
    if (!layer || !b || failed || firstFailure(to.checks)) {
      write({ mode: next })
      return
    }
    const from = strataState(layoutStrata(d, b, kitMeasure), d, st, kitMeasure)
    const cols = morphColumns(d.columns, to.columns)
    morph.current = layerTween({
      verb: 'morph',
      from: 0,
      to: 1,
      interp: lerp,
      frame: (p) => morphFrame(from, d, to, cols, p),
      commit: () => {
        morph.current = null
        setReached({ set: next, over: instrumentView(tabId, STRATA_ID) })
      },
      layer,
      ...(card.current ? { el: card.current } : {}),
    })
  }

  const grading = gradingTag(d.grading)
  // the rule line and the checks in the Numerals setting's digits, the varga keys as written (`StrataData.figs`); a
  // tag's name is held to its word by a no-break space
  const checks = d.checks.map((c) => ({ ...c, label: d.figs(c.label), text: d.figs(c.text), withheldText: d.figs(c.withheldText) }))
  const withheld = firstFailure(checks)
  return (
    <div ref={card} className="st-host">
      <InstrumentCard
        id={STRATA_ID}
        surface="vargas"
        title="Varga Strata"
        deva="वर्ग"
        controls={
          <Segmented<VimshopakaScheme>
            label="Varga set"
            small
            value={scheme}
            onChange={changeScheme}
            options={VIMSHOPAKA_SCHEMES.map((s) => ({ value: s.id, label: <span lang="sa-Latn">{SHORT[s.id]}</span>, title: d.figs(`${s.name}, ${s.count} vargas`) }))}
          />
        }
        spoken={spokenLines(d)}
        rule={{
          what: d.figs('Viṃśopaka = sum of weight × viśva / 20 · area = score'),
          whatShort: d.figs('Viṃśopaka = sum of weight × viśva / 20'),
          source: d.figs('vargas sections 7.2–7.3'),
          tags: [
            { text: `[set\u00A0${d.schemeName}]`, kind: 'variant' },
            { text: d.figs(`[${grading.text}]`), kind: 'variant', title: d.figs(grading.title) },
            ...d.methods.map((m) => ({ text: `[${m.varga}\u00A0${m.name}]`, kind: 'variant' as const })),
          ],
          checks,
        }}
        minW={STRATA_MIN_W}
      >
        {withheld ? (
          <Withheld check={withheld} companionWhere="below" />
        ) : (
          <MeasuredMount
            id={STRATA_ID}
            label={drawingName(d)}
            layout={layout}
            state={state}
            hitProps={hitProps}
            onKeyDown={onKeyDown}
            motion={motion}
            noon={noon}
            onPaint={(_, scene) => {
              box.current = { w: scene.w, h: scene.h }
            }}
          />
        )}
      </InstrumentCard>
    </div>
  )
}
