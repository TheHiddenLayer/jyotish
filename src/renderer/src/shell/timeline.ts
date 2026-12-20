/**
 * Time-bar geometry (DESIGN §5 Time bar, §4.7 lane rules; port of prototype components.js `TB`, `nowPin`, `pinChip`,
 * `clusterMarks`, `renderLifeRibbon` and `renderChanges24`). Interval lookup over engine daśā periods only (D24): every
 * boundary is an engine `startJdUt` / `endJdUt`; nothing here derives a period. DOM-free: text widths come in as a
 * function so test/ui/shell.test.ts can run in node.
 */
import type { ChartResult, DashaKey, DashaPeriod } from '@shared/types'

/**
 * Whether the time bar may state the running Viṃśottarī as fact. For an unknown birth time the engine lists
 * `dashas.vimshottari` among the facts that are not the same at every instant of the birth date (`indeterminate`,
 * unknown-time UT-7) and chooses no tree (UT-6): it offers one seed candidate per Moon nakṣatra of the date
 * (`unknownTime.dashaCandidates`), or none when the seed is the lagna (`unknownTime.unavailable`). The tree the chart
 * carries is then the working moment's, not the native's, so the bar names no lord, no boundary and no change: it says
 * the daśā depends on the birth time and where the candidates are (the key Dashas.tsx `useNotes` reads for the same
 * fact). `candidates` counts the Viṃśottarī ones; `lagnaSeed` is the engine's reason when there are none.
 */
export type BarDashaState = { kind: 'known' } | { kind: 'unknownTime'; candidates: number; lagnaSeed: boolean }

export function barDashaState(chart: Pick<ChartResult, 'indeterminate' | 'unknownTime'>): BarDashaState {
  if (!chart.indeterminate?.includes('dashas.vimshottari')) return { kind: 'known' }
  const u = chart.unknownTime
  return {
    kind: 'unknownTime',
    candidates: (u?.dashaCandidates ?? []).filter((c) => c.system === 'vimshottari').length,
    lagnaSeed: (u?.unavailable ?? []).some((x) => x.system === 'vimshottari' && x.reason === 'lagnaSeed'),
  }
}

/**
 * Why an unknown birth time leaves no Viṃśottarī seed when the Viṃśottarī counts from the Lagna (`lagnaSeed`): the time
 * bar's second line and its title, which Home's Daśā now cell repeats word for word (model/library.ts
 * `unknownTimeDashaNote`). `Lagna` is capitalised in prose as everywhere else (Cohesion #23: these wrote `the lagna`).
 */
export const LAGNA_SEED_LINE = 'Viṃśottarī seeded from the Lagna'
export const LAGNA_SEED_TITLE = 'The Viṃśottarī is seeded from the Lagna, which depends on the birth time; the birth time is unknown'

/** One vertical grid inside the 47 px content box (48 − 1 px rule), shared by both strips. */
export const TB = { cap: 10.5, top: 16, h: 14, mid: 23, l0: 14, l1: 33, evLab: 21, ay: 28, lab: 43.5 } as const

/**
 * The two text rows of an unknown birth time, shared by the chain and both strips (INT-R w2a f2: the strips' sentences
 * sat 4.5 px above the chain's second line that says the same thing, so the bar stepped down at four heights). The
 * chain's block (`.lvl.chain-unk`) is two 14 px lines 3 px apart, 31 px centred in the 47 px box: line boxes at 8 and
 * 25, and an 11 px Inter line's baseline 11 px into its 14 px box. The strips' caption and sentence take those
 * baselines; test/e2e/steps/shell.mjs measures all three columns at 1440 and 1280.
 */
export const UNK_ROW = { cap: 19, text: 36 } as const

/** Now pin: 2 px stem, 7 × 3 px head, overhanging the lane by 3 px above and below (§4.7 rule 2). */
export const PIN = { stem: 2, head: 7, headH: 3, over: 3 } as const

export type Lvl = 'MD' | 'AD' | 'PD'
export const LVLS: readonly Lvl[] = ['MD', 'AD', 'PD']
export const MK_SIZE: Readonly<Record<Lvl, number>> = { MD: 5, AD: 4.2, PD: 3 }
export const LVL_RANK: Readonly<Record<Lvl, number>> = { MD: 0, AD: 1, PD: 2 }
export const STACK_DX = 3

export type Measure = (text: string, px: number, weight: 400 | 500 | 600) => number

export const r1 = (x: number): number => Math.round(x * 10) / 10

/** The running chain MD › AD › PD at `t` (lookup; `childrenOf` returns eager or IPC-expanded children). */
export function chainAt(mds: readonly DashaPeriod[], t: number, childrenOf: (p: DashaPeriod) => readonly DashaPeriod[] | undefined): DashaPeriod[] {
  const out: DashaPeriod[] = []
  let level: readonly DashaPeriod[] | undefined = mds
  while (level && level.length && out.length < 3) {
    const cur: DashaPeriod | undefined = level.find((p) => p.startJdUt <= t && t < p.endJdUt)
    if (!cur) break
    out.push(cur)
    level = childrenOf(cur)
  }
  return out
}

export interface DashaChange {
  jd: number
  lvl: Lvl
  /** The period that starts here at its highest level (an MD start is also an AD and PD start: one change). */
  period: DashaPeriod
  path: readonly DashaKey[]
}

/**
 * Every period start strictly after `t0` and at or before `t1`, one change per instant at its highest level, sorted.
 * PD starts appear only for ADs whose children are loaded.
 */
export function changesBetween(mds: readonly DashaPeriod[], t0: number, t1: number, childrenOf: (p: DashaPeriod) => readonly DashaPeriod[] | undefined): DashaChange[] {
  const byJd = new Map<number, DashaChange>()
  const add = (p: DashaPeriod, lvl: Lvl): void => {
    if (p.startJdUt <= t0 || p.startJdUt > t1 || p.zeroLength) return
    const have = byJd.get(p.startJdUt)
    if (!have || LVL_RANK[lvl] < LVL_RANK[have.lvl]) byJd.set(p.startJdUt, { jd: p.startJdUt, lvl, period: p, path: p.path })
  }
  for (const md of mds) {
    if (md.endJdUt <= t0 || md.startJdUt > t1) continue
    add(md, 'MD')
    for (const ad of childrenOf(md) ?? []) {
      if (ad.endJdUt <= t0 || ad.startJdUt > t1) continue
      add(ad, 'AD')
      for (const pd of childrenOf(ad) ?? []) add(pd, 'PD')
    }
  }
  return [...byJd.values()].sort((a, b) => a.jd - b.jd)
}

/** The ADs whose PDs `changesBetween` walks for the window (`t0`, `t1`]: every AD of the window, in time order. */
export function windowAds(mds: readonly DashaPeriod[], t0: number, t1: number, childrenOf: (p: DashaPeriod) => readonly DashaPeriod[] | undefined): DashaPeriod[] {
  const out: DashaPeriod[] = []
  for (const md of mds) {
    if (md.endJdUt <= t0 || md.startJdUt > t1) continue
    for (const ad of childrenOf(md) ?? []) if (ad.endJdUt > t0 && ad.startJdUt <= t1) out.push(ad)
  }
  return out
}

/**
 * The first AD that starts after `t1`: the next to enter a window that ends at `t1` as the clock moves it on. The time
 * bar asks its PDs with the window's own, so the window's advance does not take the 24-month strip back to pending.
 */
export function nextAd(mds: readonly DashaPeriod[], t1: number, childrenOf: (p: DashaPeriod) => readonly DashaPeriod[] | undefined): DashaPeriod | null {
  for (const md of mds) {
    if (md.endJdUt <= t1) continue
    for (const ad of childrenOf(md) ?? []) if (ad.startJdUt > t1) return ad
  }
  return null
}

/**
 * What the 24-month strip shows (U1 Time bar, the strip paints whole; R-R: a partial paint is a wrong paint). The chart
 * brings MD and AD, and each AD's PDs come one engine call later, so the strip waits for the PDs of every AD of the
 * window: `pending` while any has neither come nor been refused (`awaited`); then `final`, every change of the window
 * at once (`changesBetween`), with the ADs whose PDs the engine refused (`refused`), which the strip names.
 */
export type ChangesState = { kind: 'pending'; awaited: DashaPeriod[] } | { kind: 'final'; events: DashaChange[]; refused: DashaPeriod[] }

export function changesState(
  mds: readonly DashaPeriod[],
  t0: number,
  t1: number,
  childrenOf: (p: DashaPeriod) => readonly DashaPeriod[] | undefined,
  failed: (p: DashaPeriod) => boolean,
): ChangesState {
  const ads = windowAds(mds, t0, t1, childrenOf)
  const awaited = ads.filter((ad) => !childrenOf(ad) && !failed(ad))
  if (awaited.length) return { kind: 'pending', awaited }
  return { kind: 'final', events: changesBetween(mds, t0, t1, childrenOf), refused: ads.filter((ad) => !childrenOf(ad)) }
}

export interface Cluster {
  items: DashaChange[]
  top: DashaChange
  x: number
  /** Half-extent used for touching: marker size plus the stacked diamond's offset. */
  s: number
}

/** Merge changes whose diamonds would touch (centres closer than sᵢ + sⱼ + 2); the highest level (earliest on a tie) draws. */
export function clusterMarks(events: readonly DashaChange[], X: (jd: number) => number): Cluster[] {
  const out: Cluster[] = []
  const sz = (items: readonly DashaChange[], top: DashaChange): number => MK_SIZE[top.lvl] + (items.length > 1 ? STACK_DX : 0)
  for (const e of events) {
    let cl: Cluster = { items: [e], top: e, x: X(e.jd), s: MK_SIZE[e.lvl] }
    for (;;) {
      const p = out[out.length - 1]
      if (!p || cl.x - p.x >= p.s + cl.s + 2) break
      out.pop()
      const items = p.items.concat(cl.items)
      const top = items.reduce((a, b) => (LVL_RANK[b.lvl] < LVL_RANK[a.lvl] ? b : a))
      cl = { items, top, x: X(top.jd), s: sz(items, top) }
    }
    out.push(cl)
  }
  return out
}

/** Diamond path of radius r centred at (x, cy). */
export function diamond(x: number, cy: number, r: number): string {
  return `M${r1(x)} ${r1(cy - r)}L${r1(x + r)} ${r1(cy)}L${r1(x)} ${r1(cy + r)}L${r1(x - r)} ${r1(cy)}Z`
}

/** Now-pin path and its stem's x extent; `x` is the integer pixel boundary at the stem's centre. */
export function nowPin(x: number, yTop: number, yBot: number): { d: string; x0: number; x1: number } {
  const t = yTop - PIN.over
  const b = yBot + PIN.over
  const hw = PIN.head / 2
  const sw = PIN.stem / 2
  return { d: `M${x - hw} ${t}H${x + hw}L${x + sw} ${t + PIN.headH}V${b}H${x - sw}V${t + PIN.headH}Z`, x0: x - sw, x1: x + sw }
}

/** The knock-out chip of a ribbon label (keys and digits: ink is cap height .74 em + 1 px), 1.5 px wider each side. */
export function labelChipBox(x: number, baseline: number, width: number, fs: number): [number, number, number, number] {
  return [x - 1.5, baseline - fs * 0.74 - 1, x + width + 1.5, baseline + 1]
}

/** Knock-out chip behind a label the pin's stem crosses; none without a pin (the daśās have ended or not begun). */
export function pinChipBox(pin: { x0: number; x1: number } | null, x: number, baseline: number, width: number, fs: number): [number, number, number, number] | null {
  if (!pin) return null
  const box = labelChipBox(x, baseline, width, fs)
  return pin.x1 + 1 > box[0] && pin.x0 - 1 < box[2] ? box : null
}

export interface RibbonSeg {
  p: DashaPeriod
  a: number
  b: number
  fill: 'seg-a' | 'seg-b'
  /**
   * Label x: segment start + 2, or for the birth MD the birth line + 2, or its own start + 2 (over the pre-birth hatch,
   * on a knock-out chip) when its key has no room after the birth line; for the running MD whose key does not end
   * inside its segment, the key centred on the segment (on a knock-out chip, over the outline's sides).
   */
  tx: number
  past: boolean
  cur: boolean
  labelled: boolean
  /**
   * Knock-out chip box when the pin stem crosses the label, the label lies over the pre-birth hatch, or it is the
   * running MD's centred key.
   */
  chip: [number, number, number, number] | null
}

/**
 * The mark of a run of Mahādaśās too narrow for their keys when even `+n` has no room in it: a dot, so no MD is a
 * blank segment (its tooltip names the members).
 */
export const RIBBON_DOT = '•'

/**
 * A run of adjacent Mahādaśās (one or more), each too narrow for its key (a zoomed-in window), drawn as one mark at
 * the run's start (the label grammar: x = a + 2) whose tooltip names every member: `+n` for two or more, or `•`
 * (RIBBON_DOT) for a lone MD or when `+n` has no room either (a `+1` read as "one more" beside nothing).
 */
export interface RibbonMark {
  members: DashaPeriod[]
  /** `+n` (n = members.length), or RIBBON_DOT. */
  text: string
  tx: number
  w: number
  /** The first member's fill, for the knock-out chip behind the mark where the now pin crosses it. */
  fill: RibbonSeg['fill']
  chip: [number, number, number, number] | null
}

export interface RibbonLayout {
  W: number
  fs: number
  segs: RibbonSeg[]
  /** `+n` (or `•`) marks for runs of adjacent MDs that each cannot carry their key. */
  marks: RibbonMark[]
  /** Pre-birth hatch [x0, x1] or null. */
  pre: [number, number] | null
  birthX: number
  /** The now pin's x; null when now lies outside the MDs (the daśās have ended, or not begun): no pin is drawn then. */
  nowX: number | null
  pin: { d: string; x0: number; x1: number } | null
  cur: { x: number; w: number } | null
  /**
   * MDs with neither their key nor a mark: a run too narrow even for the dot, in practice the stub of the birth MD left
   * after birth (a few px at most). Each is still named by its segment's tooltip and in the ribbon's accessible name.
   */
  unlabeled: string[]
}

/**
 * The life ribbon's MD label size: 10 px (SCOPE I4, data text ≥ 10 px with no exceptions, supersedes DESIGN §4.7 rule
 * 8's 10 / 9.5 / 9 / 8.5 ladder and the prototype's 9 px). An MD whose key does not fit takes a mark (`+n`, `•`) and
 * its tooltip, never a smaller key.
 */
export const RIBBON_FS = 10

/**
 * Life ribbon (Mahādaśās across the life). One label size for every MD (§4.7 rule 8): `RIBBON_FS`, at 1440 and 1280
 * and however wide the strip; an MD too narrow for its key (the few months of the birth MD left after birth, the short
 * MDs of a zoomed-in window) takes a mark instead.
 *
 * Each MD is drawn with its own key, and only its own: it never takes a neighbour's, and a neighbour never takes it.
 * A key is drawn when it ends inside its segment, 0.5 px short of its end (the next label starts 2 px into its own
 * segment, so 2.5 px still separate them): at 1440 and 1280 every key has full room, and at 150 % zoom a 10-year MD
 * keeps its key. The birth MD's key starts at the birth line; where the few weeks or years left after birth have no
 * room for it, it starts at the MD's own start instead, over the pre-birth hatch on a knock-out chip, so the MD is
 * named rather than marked (q3 U4-0: a 1863 birth showed `+1` there at 1280). What is left are MDs too narrow even
 * for that, narrow ones in a zoomed-in window. Each run of them is one mark at the run's start (a run beginning with
 * the birth MD may start at that MD's own start, over the hatch, like its key), so no MD is a blank segment: `+n` for
 * a run of two or more when it ends inside the run by the same rule, else a dot (`•`, 4.5 px) when that does; a lone
 * MD's mark is the dot. Only a run too narrow even for the dot is left to its tooltip (`unlabeled`). A mark never
 * takes in a labelled neighbour.
 *
 * The running MD, the one segment drawn outlined in the accent, always keeps its own key while the ribbon has room for
 * it (INT-R q1: at 200 % the saved chart's 100 px ribbon folded all ten MDs into one `+10`, Śani's outlined segment an
 * empty box, its 12.3 px key 1 px short of its 11.3 px room). When its key does not end inside its segment, it is
 * centred on the segment, on a knock-out chip over the outline's sides (and its neighbours' edges, where it is wider
 * than the segment), kept 2 px inside the ribbon; a neighbour's key it would come within 2.5 px of gives way (to a mark
 * or its tooltip, as any narrow MD), and the marks on either side end or start 2.5 px clear of it, so the runs read
 * `+3 · Sa · +6`.
 *
 * Now is pinned only while it lies within the MDs: after the last one ends (a chart born long ago) or before the
 * first begins, no pin is drawn and `nowX` is null, never a pin clamped to the ribbon's end that reads as now.
 */
export function layoutRibbon(mds: readonly DashaPeriod[], jdBirth: number, now: number, W: number, keyText: (k: DashaKey) => string, measure: Measure): RibbonLayout | null {
  const first = mds[0]
  const last = mds[mds.length - 1]
  if (!first || !last || W <= 0) return null
  const t0 = first.startJdUt
  const t1 = last.endJdUt
  const X = (jd: number): number => ((jd - t0) / (t1 - t0)) * W
  const startX = (p: DashaPeriod): number => (p.startJdUt < jdBirth ? X(jdBirth) : X(p.startJdUt))
  const fs: number = RIBBON_FS
  const nowX = now >= t0 && now <= t1 ? Math.round(X(now)) : null
  const pin = nowX === null ? null : nowPin(nowX, TB.top, TB.top + TB.h)
  /** Text of width w drawn at tx ends inside a segment (or run) ending at b. */
  const endsInside = (w: number, tx: number, b: number): boolean => w <= b - tx - 0.5
  let cur: RibbonLayout['cur'] = null
  const segs = mds.map((p, i): RibbonSeg => {
    const a = X(p.startJdUt)
    const b = X(p.endJdUt)
    const isCur = p.startJdUt <= now && now < p.endJdUt
    if (isCur) cur = { x: Math.round(a) + 0.5, w: Math.round(b - a) - 1 }
    const w = measure(keyText(p.key), fs, 600)
    const fill = i % 2 ? 'seg-b' : 'seg-a'
    const base = { p, a, b, fill, past: p.endJdUt <= now, cur: isCur } as const
    const tx = startX(p) + 2
    if (endsInside(w, tx, b)) return { ...base, tx, labelled: true, chip: pinChipBox(pin, tx, TB.mid + 3.5, w, fs) }
    // the birth MD without room after the birth line: from its own start, over the hatch, on a knock-out chip
    if (p.startJdUt < jdBirth && endsInside(w, a + 2, b)) return { ...base, tx: a + 2, labelled: true, chip: labelChipBox(a + 2, TB.mid + 3.5, w, fs) }
    return { ...base, tx, labelled: false, chip: null }
  })
  // The running MD's key when it does not end inside its segment: centred on the segment, on a knock-out chip, and the
  // neighbours' keys within 2.5 px of it give way (they join the runs below).
  const ci = segs.findIndex((s) => s.cur)
  let curKey: { x0: number; x1: number } | null = null
  if (ci >= 0 && !segs[ci]!.labelled) {
    const s = segs[ci]!
    const w = measure(keyText(s.p.key), fs, 600)
    const tx = Math.min(Math.max((s.a + s.b) / 2 - w / 2, 2), W - 2 - w)
    if (tx >= 2 - 1e-9) {
      segs[ci] = { ...s, tx, labelled: true, chip: labelChipBox(tx, TB.mid + 3.5, w, fs) }
      curKey = { x0: tx, x1: tx + w }
      for (const [k, n] of segs.entries()) {
        if (k === ci || !n.labelled) continue
        const nx1 = n.tx + measure(keyText(n.p.key), fs, 600)
        if (nx1 > curKey.x0 - 2.5 && n.tx < curKey.x1 + 2.5) segs[k] = { ...n, tx: startX(n.p) + 2, labelled: false, chip: null }
      }
    }
  }
  // Runs of adjacent MDs (one or more) that cannot carry their key: a `+n` mark when it ends inside the run, else a
  // dot when that does, else (the birth MD's stub) their tooltips. Beside the running MD's centred key a mark ends, or
  // starts, 2.5 px clear of it.
  const birthLine = X(jdBirth)
  const marks: RibbonMark[] = []
  const unlabeled: string[] = []
  for (let i = 0; i < segs.length; i++) {
    if (segs[i]!.labelled) continue
    let j = i
    while (j + 1 < segs.length && !segs[j + 1]!.labelled) j += 1
    const run = segs.slice(i, j + 1)
    const head = segs[i]!
    // a run that starts with the birth MD may also start at that MD's own start, over the hatch (on a knock-out chip)
    const starts = (head.p.startJdUt < jdBirth ? [head.tx, head.a + 2] : [head.tx]).map((x) => (curKey && i === ci + 1 ? Math.max(x, curKey.x1 + 2.5) : x))
    // the run's end as `endsInside` reads it: a text ends 0.5 px short of it
    const end = curKey && j === ci - 1 ? Math.min(segs[j]!.b, curKey.x0 - 2) : segs[j]!.b
    const texts = (run.length > 1 ? [`+${run.length}`, RIBBON_DOT] : [RIBBON_DOT]).map((text) => ({ text, w: measure(text, fs, 600) }))
    let mark: { text: string; w: number; tx: number } | null = null
    for (const m of texts) {
      const tx = starts.find((x) => endsInside(m.w, x, end))
      if (tx !== undefined) {
        mark = { ...m, tx }
        break
      }
    }
    if (mark) {
      const chip = mark.tx < birthLine ? labelChipBox(mark.tx, TB.mid + 3.5, mark.w, fs) : pinChipBox(pin, mark.tx, TB.mid + 3.5, mark.w, fs)
      marks.push({ members: run.map((r) => r.p), text: mark.text, tx: mark.tx, w: mark.w, fill: head.fill, chip })
    } else unlabeled.push(...run.map((r) => keyText(r.p.key)))
    i = j
  }
  const pre = first.startJdUt < jdBirth ? ([X(first.startJdUt), X(jdBirth)] as [number, number]) : null
  return { W, fs, segs, marks, pre, birthX: Math.round(X(jdBirth)) + 0.5, nowX, pin, cur, unlabeled }
}

export interface YearLabel {
  text: string
  /** The label's anchor x (`middle` centres it there, `end` ends it there). */
  x: number
  anchor: 'middle' | 'end'
  now: boolean
}

/** Year label faces (shell.css `.tl .tick-t`, `.tl .now-t`): 10 px, the data-text floor (SCOPE I4). */
const YEAR_FONT = { tick: [10, 400], now: [10, 600] } as const

/** A strip's caption face (shell.css `.tl .tick-t.cap`): 10 px (SCOPE I4; the prototype's 9). */
export const CAPTION_FONT = [10, 400] as const

/**
 * A strip's caption (`Life · Viṃśottarī mahādaśā`, `Next 24 months · changes`): the first of `options`, longest first,
 * that fits the strip's width, else the last. A zoomed-in window narrows the strips (at 200 % of 1280 the ribbon is
 * 100 px and the 24-month strip 67 px), where the full caption ran past the strip's edge and over the rule between the
 * strips; a caption is never cut and never smaller than 10 px, so it says less instead (`Viṃśottarī mahādaśā`,
 * `24 months`).
 */
export function fitCaption(options: readonly string[], W: number, measure: Measure): string {
  return options.find((t) => measure(t, CAPTION_FONT[0], CAPTION_FONT[1]) <= W) ?? options[options.length - 1] ?? ''
}

/** The strips' side padding (shell.css `.tb-ribbon` / `.tb-events` padding 0 12px): a label may overhang into it. */
export const STRIP_INSET = 12

/** The rule before the 24-month strip (shell.css `.tb-events` border-left: 1px). */
export const STRIP_RULE = 1

/** The strips the time bar draws: both, the life ribbon alone (the 24-month strip has given way), or neither. */
export type StripsFit = 'both' | 'ribbon' | 'none'

/**
 * Which strips the time bar draws beside the view instant (U1 Time bar, give-way). `room`: the bar's content width less
 * its fixed parts (the chain, the instant, the Now pill, the ← → buttons, with their margins), which never move for the
 * strips. Each strip takes its padding (and the 24-month strip its rule) from what is left, and they share the rest as
 * their flex grows say (`grow`: the ribbon's against the 24-month strip's). A strip draws on whole pixels (`Strip`
 * floors its width). The 24-month strip gives way first: where the ribbon beside it could not write its whole caption
 * (`whole`), or the 24-month strip its own shortest (`changesLeast`); then the ribbon, where alone it could not write
 * its shortest (`ribbonLeast`). Caption widths in the caption's face (`CAPTION_FONT`); all in CSS px.
 */
export function stripsFit(m: { room: number; grow: number; whole: number; ribbonLeast: number; changesLeast: number }): StripsFit {
  const free = m.room - 4 * STRIP_INSET - STRIP_RULE
  const ribbon = (free * m.grow) / (m.grow + 1)
  if (Math.floor(ribbon) >= m.whole && Math.floor(free - ribbon) >= m.changesLeast) return 'both'
  return Math.floor(m.room - 2 * STRIP_INSET) >= m.ribbonLeast ? 'ribbon' : 'none'
}

/**
 * The life ribbon's year row (DESIGN §5 Time bar, y 43.5: `1987 · 2026 · 2121`): birth year centred on the birth tick,
 * the now year on the pin, the last MD's end year flush right. The now year always shows while there is a pin; the
 * birth and end years drop when they would come within 6 px of a label already placed (a chart cast in the last few
 * years puts birth on now; a long life puts now on the end). Without a pin (`nowX` null: the daśās have ended) there
 * is no now year, so the end year reads as the end, never a clamped `2026` at its place. A centred label stays centred
 * on its tick, overhanging into the strip's 12 px side padding as the prototype's does (the birth year of a chart
 * whose first MD began before birth sits at x ≈ −5); only a label that would leave the strip's box altogether is moved
 * in.
 */
export function placeYearLabels(
  birthX: number,
  nowX: number | null,
  W: number,
  years: { birth: number; now: number; end: number },
  measure: Measure,
  /** A year as drawn (the display's numerals: `२०२६`); its width is measured as drawn. */
  fmt: (year: number) => string = String,
): YearLabel[] {
  const placed: [number, number][] = []
  const out: YearLabel[] = []
  const put = (text: string, at: number, anchor: YearLabel['anchor'], now: boolean): void => {
    const [px, wt] = now ? YEAR_FONT.now : YEAR_FONT.tick
    const w = measure(text, px, wt)
    const x = anchor === 'end' ? W : Math.min(Math.max(at, w / 2 - STRIP_INSET), W + STRIP_INSET - w / 2)
    const l0 = anchor === 'end' ? W - w : x - w / 2
    if (placed.some((b) => l0 < b[1] + 6 && l0 + w > b[0] - 6)) return
    placed.push([l0, l0 + w])
    out.push({ text, x: r1(x), anchor, now })
  }
  if (nowX !== null) put(fmt(years.now), nowX, 'middle', true)
  put(fmt(years.birth), birthX, 'middle', false)
  put(fmt(years.end), W, 'end', false)
  return out
}

/**
 * Month ticks of the 24-month strip that fit: each label (10 px, centred on its tick) inside the strip and at least
 * 6 px clear of the one before; the rest are dropped, never overprinted (a zoomed-in window narrows the strip).
 */
export function fitTicks<T extends { x: number; text: string }>(ticks: readonly T[], W: number, measure: Measure): T[] {
  const out: T[] = []
  let right = -Infinity
  for (const t of ticks) {
    const w = measure(t.text, YEAR_FONT.tick[0], YEAR_FONT.tick[1])
    const a = t.x - w / 2
    const b = t.x + w / 2
    if (a < 0 || b > W || a < right + 6) continue
    out.push(t)
    right = b
  }
  return out
}

export interface ChangeLabel {
  x: number
  key: string
  lvl: Lvl
}

/**
 * Labels for the 24-month strip, on their own row above the markers, centred on the glyph and clamped to the strip.
 * Priority MD, then AD, then the next change; a lower-priority label within 6 px of a placed one is dropped. An
 * MD or AD label that cannot be placed is returned in `dropped` (an audit error).
 */
export function placeChangeLabels(cls: readonly Cluster[], W: number, keyText: (k: DashaKey) => string, measure: Measure): { labels: ChangeLabel[]; dropped: string[] } {
  const placed: [number, number][] = []
  const labels: ChangeLabel[] = []
  const dropped: string[] = []
  const order = cls
    .map((cl, i) => ({ cl, pri: cl.top.lvl === 'MD' ? 0 : cl.top.lvl === 'AD' ? 1 : i === 0 ? 2 : 3 }))
    .filter((q) => q.pri < 3)
    .sort((p, q) => p.pri - q.pri)
  for (const { cl, pri } of order) {
    const e = cl.top
    const key = keyText(e.period.key)
    const lw = measure(`${key} ${e.lvl}`, 10, 600)
    const l0 = Math.min(Math.max(0, cl.x - lw / 2), W - lw)
    if (placed.some((b) => l0 < b[1] + 6 && l0 + lw > b[0] - 6)) {
      if (pri < 2) dropped.push(`${key} ${e.lvl}`)
      continue
    }
    placed.push([l0, l0 + lw])
    labels.push({ x: l0, key, lvl: e.lvl })
  }
  return { labels, dropped }
}

/** Two glyphs closer than their sizes + 1 px (`auditMarks`): returns the offending x positions. */
export function touchingMarks(cls: readonly Cluster[]): number[] {
  const bad: number[] = []
  for (let i = 1; i < cls.length; i++) {
    const a = cls[i - 1]!
    const b = cls[i]!
    if (b.x - a.x < a.s + b.s + 1) bad.push(r1(b.x))
  }
  return bad
}

/**
 * The same period in a recomputed tree (a calculation-settings change moves every boundary): walk the new tree down
 * `old.path`, at each level taking the period with that key nearest the old period's start (0 when its span holds that
 * instant; a lord recurs in a long life, so the key alone is not enough). Returns null when the path leaves the tree
 * or reaches a level that is not loaded (`childrenOf` returns eager or IPC-expanded children). Lookup only (D24): the
 * result is an engine object.
 */
export function resolvePeriod(mds: readonly DashaPeriod[], old: DashaPeriod, childrenOf: (p: DashaPeriod) => readonly DashaPeriod[] | undefined): DashaPeriod | null {
  const t = old.startJdUt
  const dist = (p: DashaPeriod): number => (p.startJdUt <= t && t < p.endJdUt ? 0 : Math.min(Math.abs(p.startJdUt - t), Math.abs(p.endJdUt - t)))
  let level: readonly DashaPeriod[] | undefined = mds
  let hit: DashaPeriod | null = null
  for (const key of old.path) {
    const cands = (level ?? []).filter((p) => p.key === key && p.system === old.system)
    if (!cands.length) return null
    hit = cands.reduce((a, b) => (dist(b) < dist(a) ? b : a))
    level = childrenOf(hit)
  }
  return hit && hit.level === old.level ? hit : null
}

/** The change before / after `from` in a sorted list (stepping with the time bar's ← → buttons). */
export function stepChange(list: readonly DashaChange[], from: number, dir: -1 | 1): DashaChange | null {
  if (dir > 0) return list.find((c) => c.jd > from) ?? null
  for (let i = list.length - 1; i >= 0; i--) if (list[i]!.jd < from) return list[i]!
  return null
}
