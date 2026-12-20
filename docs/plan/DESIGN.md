# Jyotish — Final design system ("Observatory", final)

Status: **authoritative** for the React port. It supersedes the observatory, instrument and manuscript explorations.
The prototype in this folder is the reference implementation. Every number below is taken from
`jyotish.css`, `js/chart.js`, `js/components.js` and `js/screens.js` as shipped. Where this document and the
prototype disagree, the prototype wins; fix this document.

```
final/
  01-home.html … 08-vargas.html   screens (open with ?scheme=light|dark; default follows prefers-color-scheme)
  jyotish.css                     tokens + every component class
  data.js                         ENGINE JSON (CHART1, CHART2, PANCH) + APP.now/gazetteer/sensitivity
  fixtures.js                     APP SHELL FIXTURES (library metadata, notes, activity log): not engine output
  js/core.js                      pure formatters + derived facts                  → src/shared + model
  js/icons.js                     16px stroke icon set (IC)                         → components/Icon.tsx
  js/chart.js                     size classes, geometry, packer, renderer, verify  → renderer/src/chart/*
  js/components.js                HTML-string components                            → renderer/src/components/*
  js/screens.js                   screen composers + measured renderers (mounts)    → renderer/src/views/*
  tools/shootall.cjs              electron final/tools/shootall.cjs final final/shots all light,dark
  tools/evalpage.cjs              evaluate an expression in a page (debugging, packer test vectors)
  tools/crop.cjs                  electron tools/crop.cjs <page> <scheme> <prefix> x,y,w,h …  (2x crops for review;
                                  keep every rect inside the 1440×900 window, or capturePage never returns)
  tools/widthcheck.cjs            electron tools/widthcheck.cjs final all 1280,1366,1440 light,dark — per page × width ×
                                  scheme: documentElement scrollWidth vs clientWidth, .app width, any element whose
                                  right edge passes the viewport, and __errors (§2.3 Shell)
  tools/resizecheck.cjs           electron tools/resizecheck.cjs <page> 1440 1280 — loads at one width, live-resizes to
                                  another, and requires every measured mount to equal a cold render at the new width
  tools/measure.cjs               evalpage at any window width: electron tools/measure.cjs <page> <w> <scheme> <expr>
  tools/pngdiff.cjs               electron tools/pngdiff.cjs <dirA> <dirB> [outdir] — changed pixels + bbox per shot
  tools/patch-inter.py            build step: Inter whose tnum leaves the hyphen proportional (§2.2)
  fonts/                          Inter (opsz; latin face patched by tools/patch-inter.py), Source Serif 4 (opsz),
                                  Noto Sans Devanagari 400/500/600 (OFL, woff2)
  shots/<page>-<light|dark>.png   1440×900 @2x reference renders
  shots/1280/<page>-<scheme>.png  1280×900 @2x renders of the compact tier (§2.3)
```

Every page sets `window.__errors=[]` before anything else and pushes every self-check failure into it. A page is
releasable only when `__errors` is empty, `__verify.problems` is empty, `__verify.chips === 0`,
`__verify.clipped` and `__verify.wrapped` are empty, and the type audit (§8) reports nothing. The shell and spill
audits (§8) are part of `__errors`: the window never scrolls sideways. All 16 renders (8 pages × light, dark) meet this
as shipped at 1440×900 and at 1280×900, and `tools/widthcheck.cjs` finds every page clean at every width from 1280 to
1728 in both schemes.

---

## 1. Invariants (from NORTH-STAR, enforced in code)

| # | Rule | Where it is enforced |
|---|------|----------------------|
| I1 | Tabular numerals everywhere. | `body { font-variant-numeric: tabular-nums }` and `.chart text { font-variant-numeric: tabular-nums }`. The `font` shorthand is **banned** (Chromium's shorthand resets `font-variant-numeric` to `normal`, which silently turned digits proportional in 155 rules): every rule uses the longhands `font-weight; font-size; line-height; font-family`, and form controls take `font: inherit`, the one allowed use. `typeAudit` (§8) lints every stylesheet rule and inline style for the shorthand, and checks that **every rendered text node holding a digit** computes `tabular-nums`. Tabular figures never widen the hyphen: the bundled Inter is patched (`tools/patch-inter.py`, §2.2) and `hyphenAudit` fails the page if the unpatched face loads. |
| I2 | Angles are **truncated**, never rounded (5°38′27.9″ → 5°38′27″). | `splitZodiacal`, `splitAbs`, `truncFixed` |
| I3 | **One accent**, used only for interaction, selection and *now*. Lagna has its own hue (saffron), which is never used for state. | tokens §2.1 |
| I4 | Colour is never the only signal. R/C are letters, dignity is an arrow shape, kāla is a hatch, now is a pin (a line across stacked lanes) plus a label, and past is a fade plus the word "past". | components §5 |
| I5 | Exact North / South / East geometry. The Lagna is marked in each style by shape, not only by colour. | §4.2 |
| I6 | Labels never overlap, never clip, never sit on furniture. | `verify()` §4.6 · lanes audit §4.7 · sky-strip audit (§5) · `selfCheck` clipped (both axes), wrap and squeeze audits · now audit · rendered-vs-packed width audit (§8) |
| I7 | R and C markers. | `markers()` · size-class `marks` |
| I8 | IAST and Devanagari render correctly. They are tagged `lang="sa-Latn"` / `lang="sa-Deva"`, and every clipped line box is ≥ 1.35 × font-size so marks above the cap height are not cut. | `sa()`, `deva()`, CSS |
| I9 | Every astronomical or calendrical value comes from engine JSON. Shell data is a labelled fixture (§9). | `data.js` vs `fixtures.js` |

---

## 2. Tokens

### 2.1 Colour: exact values (CSS custom properties)

Dark ("night sky") is `:root` and `[data-theme='dark']`. Light ("star atlas") is `[data-theme='light']`.
The theme comes from `?scheme=light|dark`, or else from `prefers-color-scheme`. The React app stores it in settings and sets `data-theme` on `<html>`.

| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg-void` | `#05070C` | `#E8EBF1` | window chrome, toolbar, status bar, sidebar |
| `--bg-canvas` | `#080B12` | `#F2F4F8` | work area behind panels |
| `--bg-surface` | `#0C1019` | `#FFFFFF` | panels, inspector, time bar |
| `--bg-raised` | `#121827` | `#F7F8FB` | chips, note cards, cursor pill |
| `--bg-sunken` | `#070910` | `#F3F5F8` | wells, segmented track, empty states |
| `--bg-overlay` | `#141A28` | `#FFFFFF` | palette, sheet, toast |
| `--bg-hover` | `rgba(230,236,248,.055)` | `rgba(18,23,34,.045)` | hover wash |
| `--bg-active` | `rgba(230,236,248,.09)` | `rgba(18,23,34,.08)` | pressed |
| `--line-faint` | `#131926` | `#EEF0F4` | row rules |
| `--line` | `#1C2331` | `#E1E5EC` | panel edges, header rules |
| `--line-strong` | `#2A3346` | `#CBD1DC` | segment outlines, kbd |
| `--line-control` | `#5B6884` | `#7D879C` | input borders (≥ 3:1 on surface **and** canvas) |
| `--text-1` | `#E6EAF2` | `#121722` | primary |
| `--text-2` | `#A9B3C7` | `#434D61` | secondary |
| `--text-3` | `#8590A6` | `#5A6478` | tertiary, labels (≥ 4.5:1 on every background) |
| `--text-4` | `#4E586D` | `#A9B0BE` | disabled, separators only (never for information) |
| `--accent` | `#6CB6FF` | `#0A64D8` | interaction · selection · now |
| `--accent-hi` | `#93C9FF` | `#0956BB` | hover on accent |
| `--accent-ink` | `#03101F` | `#FFFFFF` | text on accent |
| `--accent-wash` | `rgba(108,182,255,.13)` | `rgba(10,100,216,.09)` | selected row / pill fill |
| `--accent-wash-2` | `rgba(108,182,255,.065)` | `rgba(10,100,216,.045)` | focus-bhāva fill, current segment |
| `--accent-line` | `rgba(108,182,255,.6)` | `rgba(10,100,216,.6)` | current-segment outline, NOW tag |
| `--lagna` | `#F3A35C` | `#A84D0A` | Lagna text, Lagna marks, lagna-lord underline |
| `--lagna-wash` | `rgba(243,163,92,.12)` | `rgba(168,77,10,.08)` | reserved |
| `--positive` | `#52D19C` | `#13794F` | verified / saved ticks (never on charts) |
| `--negative` | `#FF8577` | `#B42318` | errors (never on charts) |
| `--caution` | `#E2CF63` | `#6E6400` | birth-time uncertainty, D9-change marks, callouts |
| `--caution-wash` | `oklch(0.262 0.042 100)` | `oklch(0.975 0.028 100)` | callout fill. Opaque OKLCH, so text-1 on it keeps the measured contrast (an alpha wash shifted with whatever lay under it); same hue as `--caution`. |
| `--night-band` | `#05070C` | `#D3D9E3` | the night half of the Today day bar. Light: 1.34 : 1 against `#F7F8FB`, so sunset reads as a step, not as a hairline. |
| `--chart-fill` | `#0B0F18` | `#FFFFFF` | chart background |
| `--chart-frame` | `#8D9AB5` | `#3B4558` | outer frame |
| `--chart-line` | `#56647F` | `#848FA5` | inner lines (≥ 3:1) |
| `--chart-num` | `#8290A8` | `#5E687C` | sign / bhāva numerals |
| `--hatch` | `rgba(164,174,195,.44)` | `rgba(70,82,104,.40)` | dṛṣṭi hatch, pre-birth hatch |
| `--seg-a` / `--seg-b` | `#111726` / `#0D121D` | `#EEF1F6` / `#F7F8FB` | alternating lane segments |
| `--scrim` | `rgba(2,4,9,.72)` | `rgba(214,219,230,.72)` | behind sheet / palette (`backdrop-filter: blur(2px)`) |
| `--moon-unlit` / `--moon-lit` / `--moon-rim` | `#0A0E17` / `#EEF1F6` / `rgba(143,163,200,.28)` | `#C5CCD8` / `#FFFFFF` / `#8590A6` | Moon porthole (`.mdisc` + `.lit`). The lit path is never stroked: the light theme once stroked it `--text-2`, which drew a 2 % Moon's sliver as a near-black limb. Light reads by the darker unlit disc under a white sliver; the rim belongs to the disc only. |
| `--dial-fill` | `#0A0E17` | `#E9EDF3` | combustion dial face (`sunDial`, `.orb .disc`) |

**Measured WCAG contrast** (`contrast.mjs`; *selected* = accent-wash over surface):

| Pair | Dark | Light |
|---|---|---|
| text-1 / surface | 15.78 | 17.93 |
| text-2 / surface · selected | 9.02 · 7.51 | 8.49 · 7.40 |
| text-3 / surface · canvas · sunken | 5.92 · 6.13 · 6.19 | 5.95 · 5.40 · 5.45 |
| accent / surface · selected | 8.85 · 7.37 | 5.49 · 4.78 |
| accent-ink / accent | 8.90 | 5.49 |
| lagna / surface · selected | 9.24 · 7.70 | 5.63 · 4.90 |
| caution / surface | 12.08 | 6.02 |
| line-control / surface · canvas | 3.40 · 3.52 | 3.61 · 3.28 |
| chart-line / chart-fill | 3.19 | 3.25 |
| chart-frame / chart-fill | 6.72 | 9.64 |

ΔE76 between lagna and accent: 94.7 in dark and 120.3 in light. The two hues cannot be confused.

`@media (prefers-contrast: more)` sets text-3 to text-2, chart-line to chart-frame and line to line-strong, and sets accent-wash to 12 % accent.

### 2.2 Type

Fonts are loaded with `@font-face` from `fonts/` using relative URLs. No network access is needed.

| Role | Family | Weights |
|---|---|---|
| UI and data | `--font-ui`: Inter (opsz), then Noto Sans Devanagari, then system-ui | 400 / 500 / 600 |
| Display (names, dates, titles) | `--font-display`: Source Serif 4 (opsz) | 400 / 500 |
| Devanagari | `--font-deva`: Noto Sans Devanagari | 400 / 500 / 600 |

| Token | px | Line height | Used for |
|---|---|---|---|
| `--fs-2xs` | 10 | 12 | chart bhāva numerals (M), lane labels |
| `--fs-xs` | 11 | 14 / 15 | secondary lines, table headers, kbd |
| `--fs-sm` | 12 | 16 | tables, kv lists, segmented control |
| `--fs-md` | 13 | 18 | body, tabs, inputs |
| `--fs-lg` | 15 | 20 | card titles (display) |
| `--fs-xl` | 17 | 22 | inspector position line |
| `--fs-2xl` | 20 | 26 | — |
| `--fs-3xl` | 26 | 32 | — |
| fixed | 21 / 24 | 24 / 30 | chart identity `h1` and Library title (display) / Today date and inspector hero (display) |

Rules:
- **Floor and steps (SCOPE I4, QA cohesion).** Data text is never under 10 px (`--fs-2xs`), with no exceptions, and
  sizes sit on the scale above (or the fixed display sizes). This supersedes every smaller size this document
  inherited from the prototype: the 7–9.5 px sign numerals and marks of §4.1, the 9.5 px date line of §4.7 rule 6,
  the 10.5 → 9 px ribbon key ladder of §4.7 rule 8 (the ribbon's keys are 10 px, `timeline.ts` `RIBBON_FS`, and a key
  without room gives way to a `+n` mark or a dot), the 9 px time-bar captions of §5 (10 px; a narrow strip shows a
  shorter caption, `fitCaption`, never a smaller one), and 9 / 9.5 px keycaps, level keys and ticks. The 11.5 and
  12.5 px strays snap to 11 / 12 / 13. `test/ui/tokens.test.ts` holds the shell's sheets to it.
- **Numbers.** Use 600 weight for the value and 400 for the unit word. Degrees are shown as `5°38′27″`, with U+2032 and U+2033 and no spaces. The minus sign is U+2212.
- **Hyphens stay proportional under `tnum`.** Inter's `tnum` lookup also swaps `-` for a figure-width glyph
  (1328 against 942 units: 8.43 against 5.98 px at 13 px), which set every ISO date as `2027 - 08 - 27` and prose
  as `Whole - sign`. Between figures Inter's `calt` first turns the hyphen into `hyphen.case`, which `tnum` maps to
  `hyphen.case.tf`, so a patch of the bare hyphen alone changes prose but not dates. `tools/patch-inter.py` (fontTools)
  takes the hyphen's whole substitution closure (hyphen-minus, U+2010, U+2011 and every glyph a non-`tnum` single
  substitution makes from them: `hyphen`, `hyphen.case`) out of every `tnum` single substitution and writes
  `fonts/inter-latin-opsz-normal-tnumfix.woff2`. Digits, colon, period and the minus sign U+2212 keep their tabular
  forms, so date columns still align. Production bundles the patched face the same way. `hyphenAudit` (§8) measures,
  at 13 px, ten bare hyphens and the two hyphens inside `2027-01-06` with `tnum` against one proportional hyphen
  (5.98 px) and fails on any difference over 0.05 px. `2027-01-06` now sets at 79.4 px (was 84.3). Digit-free chrome prose (status items, intake hints and asides) also sets
  proportional (`font-variant-numeric: normal`); any figure inside carries `.num` or `<b>` and stays tabular, which
  the I1 node audit checks.
- **Dates** are ISO `2027-03-16`. Times are `07:35`, and seconds appear only where seconds matter (D9 changes `04:54:33`, LMT `+05:21:07`). An offset is a clock setting, not an angle: it is written to the nearest second, so an LMT offset and its gap from the zone add up to the zone's offset (`+05:21:07` and `8 min 53 s behind IST` make IST's 5:30:00; Chennai's mean time at 80.27847° E is +5:21:06.83). The zone abbreviation follows: `IST` (`zabbr`: Asia/Kolkata gives IST).
- **Durations.** Vimśottarī spans use the dasha year. `durYmd(days, Y)` gives y, m and d with Y/12 months and a ½-minute epsilon: `20y 0m 0d`, `4m 16d`.
- **Calendar remaining and age** use `calDiff` on wall dates: `3m 9d`, `1y 10m 19d left`.
- **Countdowns.** At one civil day or more, show `in 99 d` (civil days in the chart zone). Under one day, show `in 2h 36m` (truncated). Past values read `… ago`. The exact `d h m s` value and timestamp always go in `title`.
- **Sanskrit terms** are IAST with diacritics (Mūlatrikoṇa, Śanivāra, Parāśarī-Lahiri v1). An English gloss goes only in `title` or in a muted `.en` span.
- **No `font` shorthand** anywhere (I1). Write `font-weight; font-size; line-height; font-family`; `line-height: normal` where a rule had none. Controls use `font: inherit`.
- **Key caps** are always grouped: `kbds('⌘', '⇧', 'A')` renders `<span class="kbds">` (inline-flex, gap 2, `flex: none`) so a chord never splits or drifts from its label.
- **Scrollbars** are thin and quiet everywhere: `* { scrollbar-width: thin; scrollbar-color: var(--line-strong) transparent }`.

### 2.3 Spacing · radii · elevation · motion · layout

```
--sp-1 2  --sp-2 4  --sp-3 6  --sp-4 8  --sp-5 12  --sp-6 16  --sp-7 20  --sp-8 24  --sp-9 32  --sp-10 40   (px)
--r-xs 3 (kbd, tags)   --r-sm 5 (chips, inputs, buttons)   --r-md 8 (panels, cards)   --r-lg 12 (palette)   --r-xl 14 (sheet)
--e1  panel hairline (dark: 3% top highlight; light: 1px line)
--e2  raised control (selected tab / segment): 1px ring + 2–8px soft shadow
--e3  popover / toast
--e4  modal (palette, sheet): ring + 12/32 + 24/64 shadows
--dur-quick 80ms (hover)  --dur-fast 120ms (press, segment)  --dur-base 180ms (panel, toast)  --dur-slow 240ms (sheet)
--ease-standard cubic-bezier(.2,0,0,1)  --ease-enter cubic-bezier(.16,1,.3,1)  --ease-exit cubic-bezier(.4,0,1,1)
prefers-reduced-motion: every duration becomes 0ms and scroll-behavior becomes auto.
--h-toolbar 44  --h-id 44  --h-viewbar 36  --h-timebar 48  --h-status 24  --w-inspector 320
```

Window reference: 1440×900. The workspace canvas is 703 px tall. Slots are `repeat(3, minmax(0,1fr))` with a 10 px gap, and each chart is s = 324 with `--inset: 17px`.
Research density (`.canvas.dense`) pays for the 46 px sky strip with slot padding 7 / 7 (not 8 / 8) and a 24 px table
header (not 26): 10 + 387 + 6 + 46 + 24 + 10 × 22 = 693 + 10 padding = 703, with no slack and no squeeze.

**Shell grid (no track is ever sized by its content).** `.app` is `grid-template-columns: minmax(0, 1fr)` with the
rows toolbar · header · main · time bar · status. Without an explicit column the implicit track took the time bar's
min-content, which included the two drawn strip SVGs: the column became 1440.76 px in a 1440 window (the inspector,
palette and status bar lost their right 0.76 px, and every slot sat on a fractional pixel), and in a 1280 window it
grew to the widest row's min-content (1315 px on Overview, 1323 on Vargas, 1368 on Daśā: the view bar's),
pushing the inspector off the right edge. The shell audit (§8) now fails any page that scrolls sideways. The same rule holds one level down: `.main` is
`minmax(0, 1fr) 320px` (`minmax(0, 1fr)` without the inspector), `.homegrid` `224px minmax(0, 1fr) 404px`, `.vgrid`
`repeat(6, minmax(0, 1fr))`. The time-bar strips (`.tb-ribbon`, `.tb-events`) are `contain: inline-size`: their
intrinsic width is zero, so the bar sizes them and never the reverse.

**Measured drawings.** Nothing measured is CSS-scaled. Every width-dependent drawing (slot and varga charts, life
ribbon, 24-month strip, sky strip, Daśā lanes, activity lanes, day scroll, Choghaḍiyā, sensitivity) is a mount that
reads its box and draws at that width; a `ResizeObserver` re-draws a mount when its box changes width (window
resize, inspector toggle), on the next animation frame. `tools/resizecheck.cjs` holds the live re-draw equal to a
cold render at the new width. Because the grid never takes width from a drawing, a re-draw cannot feed back into the
size it was drawn for.

**Responsive tiers** (CSS px of viewport width; North Star §6.3):

| Width | Tier | What changes |
|---|---|---|
| ≥ 1440 | reference | everything in this document unless a rule says "compact" |
| 1280–1439 | **compact** (`@media (max-width: 1439px)`, end of `jyotish.css`) | Three slots and the docked inspector stay. Each chrome row keeps every control and sheds only what is said elsewhere or can step down: section keycaps (§5 View bar), the slot method prefix and chips-mode Devanagari (§5 Chart card), the Motion / day column (§5 Planet table), the stacked time-bar levels (§5 Time bar), the Daśā fact line's Year and the compact tree grid (§5 Daśā explorer), the Home icon rail (§5 Home), the varga gap 8 (§5 Vargas). Charts re-quantize: at 1280 a slot is 306.7 px, so s = 270 (size class S); at 1366, s = 299. |
| 900–1279 | not yet designed | North Star: two slots, inspector as an overlay. The prototype does not implement it: at 1100 the status bar (1238 px of nowrap items), the view bar (1123) and the Overview canvas (931 in 780) overflow, and the self-checks fail. Until this tier exists the app's `minWidth` is 1280, not the North Star's 1100. |
| < 900 | not yet designed | single column (North Star) |

At 1280 the slots are 54 px shorter than at 1440 (s 270, not 324); the table panel takes the height
(`.canvas > .lower { flex: 1 0 auto }`), so its bottom edge still meets the canvas padding level with the inspector.

Z order:
1. canvas
2. sticky table rows (2–3)
3. toast (200)
4. scrim (290)
5. sheet or palette (300)

---

## 3. Data layers

```
engine JSON (data.js) ─► core (pure formatting + derived facts) ─► chart scene (geometry + packer + verify)
                                         └─► components (markup) ─► screens ─► mounts (renderers that need measured widths)
```

- **Engine** (`CHART1`, `CHART2`, `PANCH`): bodies, lagna, houses (`houseOf`, Śrīpati `bhava.sandhis`), vargas (16 charts plus vargottama and vimśopaka), dashas (Vimśottarī MD/AD with `yearDays` 365.256363), dignity, combustion, yuddha, kārakas, aṣṭakavarga, birth pañcāṅga and today's pañcāṅga.
- **Derived in core** (pure, unit-tested):
  - PD subdivision (`subdivide`, the proportional split from the AD's own lord)
  - `chainAt`, `changesAfter` / `changesBetween`
  - `related` (lord, dispositor, star lord, aspects)
  - `relatedHouse`, `moonPhase`
  - `birthDay` (vāra before sunrise)
  - `sameAsD1`
  - all formatters
- **Prototype computation, labelled.** `APP.sensitivity` gives lagna, navāṃśa and nakṣatra change times inside the ±15 min window. It is computed from ARMC plus Moon speed. In production, use engine §2.26.
- **Fixtures** (`fixtures.js` plus `APP.gazetteer`): see §9.

Mount registry (`data-mount="name"`). This is the HTML equivalent of `useLayoutEffect` together with `ResizeObserver`. It is used for every SVG whose layout depends on measured width:
- `ribbon`, `changes24`, `sky`, `actLanes`, `dayScroll`
- `lanes` (Daśā explorer), `sens` (intake)
- `treeScroll` (initial scroll)

---

## 4. Chart scene (src/renderer/src/chart)

### 4.1 Size classes (`sizeClass(s)`, s is the chart edge in CSS px)

| Class | s | ab (abbr px) | dg (deg px) | mk (marker px) | sn (numeral px) | row | gap | minGap | ngap | nminGap | details tried | marks |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| XS | < 216 | 10 | — | 7 | 8.5 | 12 | 4 | 3 | 5 | 3 | none | R only; **no dignity arrows** |
| S | < 324 | 11 | — | 7.5 | 9 | 13 | 5 | 3 | 4 | 3 | none | R C |
| M | < 444 | 12 | 10 | 8.2 | 10 | 15 | 6 | 4 | 3 | 2 | deg → none | R C |
| L | < 600 | 13 | 11 | 8.8 | 11 | 17 | 7 | 4 | 3 | 2 | dm → deg → none | R C |
| XL | ≥ 600 | 14 | 12 | 9.5 | 12 | 18 | 8 | 5 | 3 | 2 | dm → deg → none | R C |

**Chart edge is measured, not fixed.** `chartJob` + `mountChart` (components.js) draw a chart at mount at
`s = min(ref, ⌊wrap width − 2·inset − 2·pad⌋)` from the wrap's fractional box (`getBoundingClientRect`, so the drawing
is never ½ px wider than its slot), where `ref` is the edge the screen is designed around (324 in a workspace slot,
200 in a varga cell) and `inset` a CSS length (`var(--inset)` in a slot, measured with an out-of-flow probe). The chart
re-draws when its wrap changes width. A narrower window therefore moves a chart into the next size class instead of
squeezing it. The wrap records `data-s` and `data-sc` (`324` `M` at 1440, `270` `S` at 1280), and the canvas records
`data-deg="0"` when its slot charts draw no degrees (S, XS), which hides the legend's degrees key (§5 Legend).

`ngap` is the clearance between a numeral (or any furniture box) and the nearest token, so `Ma 6` can never read
as one string; the packer relaxes it to `nminGap` only when a crowded cell cannot pack otherwise (§4.4). XS
numerals are 8.5 px so the gap stays visible beside 10 px abbreviations.

Fonts:

| Element | Font |
|---|---|
| abbreviation | `600 ab Inter` |
| marker | `600 mk` (superscript at baseline − 0.42·0.68·ab·1.35, letter-spacing `MK_LS` = 0.6) |
| degrees | `400 dg` |
| numerals | `400 sn`, no stroke. Only on a hatched house does a numeral take the `.ko` knock-out (3 px `--chart-fill` stroke, `paint-order: stroke`) so hatch lines stop short of it. A stroke on unhatched ground thickened the digits into blobs. |
| furniture (South / East sign abbreviation and bhāva number) | `400`; South `--fs-2xs`; East 8 px in XS, sn − 1 otherwise |

A chart uses one abbreviation size throughout. Sizes change only by class.

Pixel snapping (`snapStroke`, `snapBase`):
- A stroke whose device width is odd snaps to floor + ½ device px.
- A stroke whose device width is even rounds.
- Baselines round to device px.

In production, text metrics come from build-time advance tables (with `tnum`), built from the patched Inter (§2.2) so a
hyphen measures what it renders. The prototype measures with a hidden
SVG `<text>` and `getComputedTextLength()`, cached per font, letter-spacing and string (§4.3). Canvas `measureText`
is not used: it cannot apply `tnum` and under-measured `18°` by 2.9 px.

Tokens (`chartTokens`):
- **Members.** Every chart includes `As` plus the nine grahas, all ten always.
- **Sort.** `As` comes first, then ascending degree within the varga sign.
- **Flags:**
  - `ll` marks the lagna lord. It is drawn with a 1.5 px `--lagna` underline centred 2.5 px below the baseline (ink base + 1.75 … base + 3.25, snapped with `snapStroke`). The box extends to base + 3.25, and the packer adds row pitch (`llExtra`, §4.4) so the rule clears the next row's ink by 1.5 px. It can never read as an overline of the row below.
  - `sel` marks the focused graha.
  - `dim` marks tokens outside the focus graha's D1 related set. Dimming applies in every slot. With house focus, it applies only in D1.
- **Hatch.** The full-dṛṣṭi hatch appears **only in D1 and Candra**, because aspects are D1 facts. Vargas show only the focus bhāva fill. With house focus, the bhāva is counted from **each chart's own lagna**.

### 4.2 Geometry (normalised to s; add `pad`, default 1)

**North Indian.** Points:

```
A(0,0) B(1,0) C(1,1) D(0,1) T(.5,0) R(1,.5) Bm(.5,1) L(0,.5) O(.5,.5)
P1(.25,.25) P2(.75,.25) P3(.75,.75) P4(.25,.75)
```

House 1 is the top-centre diamond. Houses run anticlockwise. `a` is the content anchor and `n` is the numeral position.

| h | poly | a | n |   | h | poly | a | n |
|---|---|---|---|---|---|---|---|---|
| 1 | T P2 O P1 | .5,.235 | .5,.445 |  | 7 | Bm P4 O P3 | .5,.765 | .5,.555 |
| 2 | A T P1 | .25,.085 | .25,.205 |  | 8 | Bm P3 C | .75,.915 | .75,.795 |
| 3 | A P1 L | .085,.25 | .205,.25 |  | 9 | C P3 R | .915,.75 | .795,.75 |
| 4 | L P1 O P4 | .235,.5 | .445,.5 |  | 10 | R P3 O P2 | .765,.5 | .555,.5 |
| 5 | L P4 D | .085,.75 | .205,.75 |  | 11 | R P2 B | .915,.25 | .795,.25 |
| 6 | D P4 Bm | .25,.915 | .25,.795 |  | 12 | B P2 T | .75,.085 | .75,.205 |

- **Sign in house h** = (lagnaSign + h − 1) mod 12. Numerals show sign + 1.
- **Lagna mark.** Two horizontal `--lagna` rules at y = 0.034 s and 0.054 s, centred at x = 0.5 s. The half-width is (y − pad) − 1.5, so they nest inside the apex.
- **Moon's sign.** The numeral gets a ring of radius 0.92·sn, but not in the Candra chart.
- **Numeral clearance** (`clearNumeral`). Each numeral starts at its `n` point and is pushed along the bisector of
  its cell vertex, in 0.25 px steps, until its box (half-width ½·w, half-height 0.37·sn) clears every cell edge by
  `NUM_CLEAR` = 1.5 px. With a ring, it is the ring (r + ½ stroke) that must clear by 1.5 px. A ring never touches a line.
- **Region:**
  - inset = max(3, 0.012 s)
  - house 1 `ymin` = top + 0.075 s, which clears the Lagna marks
  - `avoid` = the numeral box (glyph ± bp horizontally, ± 0.8·sn vertically; bp = 2 in XS, 3 otherwise), widened to ring + 1.5 for the Moon's sign
  - avoid gaps: `agaps = [ngap, nminGap]` (§4.1), tried in that order by the packer

**South Indian.** The signs are fixed. `SOUTH_CELL` maps sign → [row, col]:

```
Pi[0,0] Ar[0,1] Ta[0,2] Ge[0,3] Cn[1,3] Le[2,3] Vi[3,3] Li[3,2] Sc[3,1] Sg[3,0] Cp[2,0] Aq[1,0]
```

cs = s/4. The centre 2×2 holds the caption: key at 0.3·cs, then IAST and Devanagari name, then "Lagna Sg 24°37′".

Furniture sits on baseline y0 + cs − 0.075 cs:
- the sign abbreviation at x0 + 0.08 cs (start)
- the bhāva number at x0 + cs − 0.08 cs (end)
- in XS, only the bhāva number, at 0.07 cs

Lagna:
- Two `--lagna` diagonals cut the top-left corner of the lagna cell at d = 0.20 cs and 0.27 cs.
- The region is chamfered from (0.33 cs, i) to (i, 0.33 cs).

Region:
- inset i = 0.08 cs (top, left and right)
- bottom reserve b = 0.22 cs (0.20 cs in XS)
- anchor at the region centre
- row = min(z.row, ab + 2.5)

**East Indian.** The signs are fixed and run anticlockwise from Aries at top-middle. t = s/3. Corner cells are split on the outer→inner diagonal.

| sign | poly (in s) | anchor a | furniture f (corner) |
|---|---|---|---|
| Ar 0 | rect (⅓,0)–(⅔,⅓) | .5,.15 | bottom row |
| Ta 1 | (0,0)(⅓,0)(⅓,⅓) | .236,.098 | (⅓,0) tr |
| Ge 2 | (0,0)(⅓,⅓)(0,⅓) | .098,.236 | (0,⅓) bl |
| Cn 3 | rect (0,⅓)–(⅓,⅔) | .167,.483 | bottom row |
| Le 4 | (0,⅔)(⅓,⅔)(0,1) | .098,.764 | (0,⅔) tl |
| Vi 5 | (0,1)(⅓,⅔)(⅓,1) | .236,.902 | (⅓,1) br |
| Li 6 | rect (⅓,⅔)–(⅔,1) | .5,.817 | bottom row |
| Sc 7 | (⅔,⅔)(⅔,1)(1,1) | .764,.902 | (⅔,1) bl |
| Sg 8 | (⅔,⅔)(1,⅔)(1,1) | .902,.764 | (1,⅔) tr |
| Cp 9 | rect (⅔,⅓)–(1,⅔) | .833,.483 | bottom row |
| Aq 10 | (1,0)(1,⅓)(⅔,⅓) | .902,.236 | (1,⅓) br |
| Pi 11 | (⅔,0)(1,0)(⅔,⅓) | .764,.098 | (⅔,0) tl |

Triangle anchors are the incentres.

Furniture "Sg 1":
- weight 400; 8 px in XS, sn − 1 otherwise (one step under the numerals)
- in triangles, tucked into the right-angle corner, inset 0.05 t + 2 along both legs; the abbreviation and the
  number are two tspans 3 px apart, measured as `tw(abbr) + 3 + tw(n)` at the drawn weight
- in rectangles, a bottom row with the abbreviation at the start and the bhāva number at the end
- each piece of furniture becomes an `avoid` box. Triangle furniture is a **full-band** box
  ([x − 2, y − 0.75·f − 3] … [x + w + 2, y + 3], flagged `full`): `bandInterval` returns null for any row band that
  touches it, so no token ever shares the furniture's row (a token cut to one side read as part of "Sg 1").

Lagna: a 3 px `--lagna` cell edge, clipped inside the cell.

Region: inset = max(3, 0.014 s).

**All styles:**
- The focus bhāva is filled with `--accent-wash-2`.
- The keyboard house is shown by a 4 px `--accent` ring, clipped inside the cell.
- The dark theme adds an accent radial halo behind the selected graha. The halo is clipped to its own cell
  (`clipPath` per cell), so it never glows across a line into a neighbour.
- Draw order, identical in all three styles: fills → halo → hatch → lines → frame → marks (lagna, ring) →
  numerals and furniture → underlines → tokens.
- Every cell has a transparent hit shape, described in §6.

### 4.3 Token width (the packer's unit of measure)

`tw(text, font, ls)` sets a hidden SVG `<text>` to the font (Inter → `var(--font-ui)`, so fallbacks match the
render), `font-variant-numeric: tabular-nums` and `letter-spacing: ls`, and returns `getComputedTextLength()`.
Chromium adds letter-spacing after **every** glyph, the last one included, so the marker advance is measured with
its spacing rather than corrected by hand. Every drawn token carries `data-w`, the width the packer assumed; the
type audit (§8) compares it with the rendered advance.

```
w(t) = tw(abbr, 600·ab)
     + (t.sel  ? 2·SEL_PAD : 0)                         SEL_PAD = 3.5  (the focused pill is part of the token)
     + (t.mk   ? 1 + tw(mk, 600·mk, MK_LS) : 0)          MK_LS = 0.6
     + (t.arrow? 1.5 + 6 : 0)                           arrow: stroked up/down glyph, neutral ink
     + (detail≠none && dg ? 2.5 + tw(degText, 400·dg) : 0)   degText: dm → "19°24′", deg → "19°" (truncated)
chip "+n": tw("+n", 600·(ab−1)) + 8
```

### 4.4 Packer `pack(region, tokens, z)`: deterministic, reading order kept

```
maxRows = floor((ymax − ymin) / row)
for agap in region.agaps (= [ngap, nminGap]):  # 1. numeral clearance relaxes LAST (outermost rung)
  for gap in [z.gap, z.minGap]:               # 2. then the token gap
    for detail in z.details:                  # 3. drop detail before tightening any gap (dm → deg → none)
      L = tryLayout(tokens, detail, gap); if L: return L
# last resort (must never ship: verify() reports it)
keep protected tokens (As, sel, ll); fold the rest into one "+n" chip; tryLayout(kept+chip, none, minGap)

tryLayout(list, detail, gap):
  ex = max(llExtra(list), selExtra(list))      # extra pitch: lagna-lord rule, focused pill
  bo = row/2 + 0.364·ab                        # baseline offset in the band
  up   = max(0, (sel ? 0.98 : 0.78)·ab − bo) + ¼            # ink above the band (pill or glyph top) + 2× snap
  down = max(0, bo + max((sel ? 0.40 : 0.24)·ab, ll ? 3.25 : 0) − row) + ¼   # ink below it (pill foot, ll rule)
  for r in 1 … min(maxRows, n):                # 4. fewest rows first
    pitch = row + (r > 1 ? ex : 0) ; H = (r−1)·pitch + row ; span = ceil((ymax − ymin)/2)
    for k in 0 … span, dy in (k=0 ? [0] : [−k, +k]):     # 5. vertical nudge, alternating up/down
      top = anchorY − H/2 + dy
      ivs[i] = bandInterval(region, top+i·pitch, top+i·pitch+row, up, down)   for i < r ; any null → next dy
      rows = distribute(widths, ivs, gap) ; if rows: return rows

llExtra(list) = list has ll ? max(0, ceil(LL_Y + LL_W/2 + LL_CLEAR + top·ab − row)) : 0
  LL_Y 2.5 · LL_W 1.5 · LL_CLEAR 1.5 · top = 0.98 if the region holds the focused pill, else 0.78
selExtra(list) = list has sel ? max(0, ceil(1.22·ab − row)) : 0
  the pill (base − 0.98 ab … base + 0.40 ab) clears a plain row above or below only at pitch ≥ 1.22 ab:
  M and up already have it (15 ≥ 14.6); S takes +1 (13 < 13.4), XS +1 (12 < 12.2)

bandInterval(region, y0, y1, up, down):
  null if y0 < ymin or y1 > ymax
  [L,R] = intersection of the polygon chords at y0, y1 and at every vertex strictly between them
  L += inset ; R −= inset
  for each avoid box overlapping [y0 − up, y1 + down]   # the row's INK, not just its band:
    full-band furniture (East triangles) → null (no token shares that row)
    else cut on the side away from the anchor (or the narrower side if the anchor is inside the box), with gap agap
  null if R − L ≤ 6

distribute(widths, ivs, gap):
  balanced: per = ceil(n/r); row i gets min(per, remaining − rows-left) items; accept if every row is non-empty and fits
  else greedy: fill each row left to right while Σw + gap·(k−1) ≤ R−L; every row non-empty; all items placed
```

Rendering a row:

```
total = Σw + gap·(k−1)
cx    = clamp(anchorX, L + total/2, R − total/2)
x     = round(cx − total/2), pulled back inside [L, R − total] (floor / ceil); if no whole pixel fits, the exact start
base  = snapBase(y0 + row/2 + 0.364·ab)
```

Why `selExtra`, the ink band and the clamp exist: measured edges (§4.1) put slot charts at every s from 270 to 299
below 1440, and a sweep of s = 196…340 × North/South/East × D1/Candra/D9/D10/D7/D60/D3/D12 × focus Mo/Ve/bhāva 10
found, at S sizes, a focused pill overlapping the row above (South D10, Ve focus, every s 268–323), East rows touching
furniture that sat just outside the band but inside the ink (East D1 / Candra, Ve focus, s 277, 279, … 315; East
D10 and D7 at many sizes; East D3 / D12 with Mo focus even at 324–340), and rows rounded ½ px into furniture. With
the three rules the sweep has **no overlap and no furniture touch at any size**. At 1440 only two pages move (both schemes), by
≤ 2 px: the East D1 / Candra Le-2 triangle (Ve's pill row drops 1 px clear of `Le 2`) and one Vargas cell.
Remaining (capacity, not geometry; never on a shipped screen): chips at XS/S below s = 266 in crowded cells, and East
D7 with Ve focused for s = 266–302 (five grahas plus the pill in one triangle).

**Test vectors.** These use Inter metrics with `tnum`, measured as in §4.3. A production advance table must reproduce
them. Record them with the hook in `pack()`: set `window.__packLog = []`, render, read the log
(`{ids, rows:[{y0, ids}], gap, agap, pitch, detail}`).
- CHART1, D7 Saptāṃśa, North, s = 200 (XS), pad 1, house 5 (`Ve Su Ma Sa Me`; Ve is the D7 lagna lord) packs to
  three rows `[Ve Su] [Ma Sa] [Me]` at y0 = 136, 149, 162: **pitch 13** (row 12 + `llExtra` 1, so Ve's underline
  clears `Ma` by 1.5 px), gap 3 (`minGap`), agap 3 (`nminGap`), detail `none`. Baselines 145.5, 158.5, 171.5 at DPR 2;
  underline at y 148.25. It is the only cell of the 16 North vargas at s = 200 that leaves the first rung (ngap 5, gap 4).
- CHART1, D1 at s = 324 (M), house 1: one row `[As Mo]` at y0 = 69.64, gap 6, agap 3, detail `deg`.
- CHART1, D1 / Candra / D9 at s = 324 (M), with Mo focused: 0 chips and 0 problems. The focused `Mo` pill keeps ≥ gap from `As 19°`.
- All 16 vargas at s = 200, the 266 preview, the 196 and 204 XS previews, and the North, South and East workspaces each give 0 chips and 0 problems,
  the workspaces at s = 324 and at every compact-tier edge (s = 270 … 299). Sweep (`J.chart` for s = 266 … 340 ×
  North / South / East × D1, Candra, D9, D10, D7, D60, D3, D12 × focus Mo / Ve / bhāva 10): 0 problems except East D7
  with Ve focused at s = 266 … 302 (chips, see above).

### 4.5 Token boxes (shared by the renderer and verify)

| Token | Box |
|---|---|
| normal | [x, base − 0.78 ab, x + w, base + 0.24 ab]. With `ll`, the bottom is base + max(0.24 ab, 3.25) (the underline's ink). |
| sel | [x, base − 0.98 ab, x + w, base + 0.40 ab]. This is the pill: fill `--accent-wash`, 1 px `--accent`, rx 3.5. |
| chip | [x, base − 0.82 ab, x + w, base + 0.28 ab] |

### 4.6 `verify()`: runs after every chart render

Any of these fails the chart and goes to `__errors`:
1. `chips === 0`
2. The drawn id set equals the engine set `{As, Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke}`.
3. No two token boxes overlap (tolerance 0.3 px).
4. All four corners of every box lie inside the region polygon (`inConvex`, tolerance 1 px).
5. No box intersects a numeral box or any `avoid` furniture box.
6. **Lagna-lord clearance.** Nothing may start below an `ll` token within its underline + 1.5 px
   (`lagna-lord rule under X crowds Y`).
7. **Numeral clearance.** Every numeral box, and every Moon ring, clears each edge of its cell by ≥ 1.5 px
   (`numeral N ring only c px from a cell edge`).

### 4.7 Lanes audit: Daśā explorer, life ribbon, day scroll, sensitivity

1. Every drawn line segment is tested against every text box (Liang–Barsky). No stroke may cross text.
2. **Now has its own form: the now pin** (`nowPin`, components.js), used wherever a current segment is outlined
   (Daśā lanes, life ribbon). The outline `.cur-o` is a 1 px accent rule exactly the lane height; the pin is a 2 px
   accent stem with a 7 × 3 px head, running 3 px above and 3 px below the lane, so it can never be read as an edge
   that splits the current period in two. (A 1 px line the lane's height did exactly that: the Ju PD read as two
   boxes and its label appeared to start at today.) Paint order: fills, boundaries, lane outline, `.cur-o`, pin, labels.
3. **Labels never move.** A label marks where its period begins (x = a + 3). If the pin's stem (± 1 px) would cross a
   label row, that label sits on a knock-out chip (`pinChip`, class `pin-ko`) in its own segment's fill, drawn over
   the stem: the stem visibly passes behind the label and the head and tail stay readable outside the lane. Two
   crossed rows share one chip, so no 2 px fragment of stem shows between them. `__verify.lanes.chips` counts them
   (1 at the reference time: `2026-10` under the Ju PD).
   The audit: the head touches no text; the stem touches no text except a label on its chip; the tail stays in
   the SVG. Axis ticks and tick labels keep 3 px clear of the head; the deepest axis's `now …` label sits 1 px above
   the tick labels so its box clears the head.
4. Text boxes may not overlap.
5. Labels sit at segment start: x = a + 3 in the Daśā lanes (a + 2 in the ribbon, a + 3.5 in the day scroll). The
   current-segment outline is drawn **after** the lane outline, so its top and bottom edges are never overdrawn.
6. The label grammar is uniform: `Key` (600 10.5) on line 1 and `yyyy-mm` (400 9.5, text-3) on line 2 where the
   lane is tall enough. A label needs `max(key, date) + 2` px; the narrowest Daśā segment at 1440 (Su AD in Ve MD,
   48.3 px) fits `2012-02` (41.3 px with the patched hyphen) with 3 px before and 4 px after.
7. Daśā lanes use a two-rung **ladder**: key over `yyyy-mm`, then the key alone (centred on the lane, as in the
   one-line Life lane) when the segment is narrower than its date; every label is a `<g>` whose `<title>` names the
   period and its start (`Sūrya AD · from 2012-02-25`), so the date a key-only rung hides stays one hover away.
   `__verify.lanes.keyOnly` lists them (none at 1440; `Ve›Su` and `Ve›Me›Su` below it: 37.3 px at 1280 against the
   43.3 the date needs). A segment that cannot fit even its key is an error (`lanes: unlabeled sliver Ve›Su room r
   need n`). Day-scroll lanes use a label **ladder**: the full name, then the short form (tithi `Kṛ 14`, Amāvāsyā `Amā`, Pūrṇimā `Pūr.`;
   other lanes the first three letters + `.` when the name is longer than five), **never an ellipsis**. Only a
   sunrise-edge stub under 24 px may stay unlabelled; it is named in the limb list instead.
8. The life ribbon picks **one** label size for every MD: the largest of 10 / 9.5 / 9 / 8.5 px for which all labels fit.
9. Pre-birth time is hatched. The axis ticks drop any label that collides with a reserved label (birth, now, sunrise, sunset).
10. **Change markers** (time bar, Home lanes) never touch: `auditMarks` requires ≥ 1 px between diamond outlines
   after clustering (§5 Time bar).
11. **Now is never an edge** (`nowAudit`, every `.cur-o` and every day-scroll `.seg.cur`): inside an outlined current
    segment, a vertical line with the outline's stroke width (± 0.5) that does not run ≥ 3 px past it at both ends is
    an error (`now audit: .now at x … inside .cur-o matches its 1 px edge`), and a now pin must overhang it by
    ≥ 2.5 px both ways. Pieces of one line broken around labels (same class, same x) are tested as their union, so a
    line broken into lane-height pieces still fails. The day scroll's now line passes: its pieces run from the axis
    through all six lanes. `__verify.nowMarks` counts the marks checked (4 on the Daśā page: three lane pins and the
    ribbon pin; 4 on Home: the now line in the Tithi, Nakṣatra, Yoga and Karaṇa lanes).

---

## 5. Components (HTML-string prototype → React)

### Toolbar · tab strip
- Height 44 on `--bg-void`.
- Home button: icon button 30 high; on Home it is selected (surface + `--e2`).
- Chart tab: height 30, r 7, padding 0 10/12. It contains:
  - Moon porthole (16 px, the Moon's phase at birth)
  - name (500 13)
  - `Cn · Cn` (lagna · Moon sign, text-3)
  - `±15 min` conf chip (caution), only when the birth time is not exact (one form everywhere, chips and prose alike: `m` is metres in the same header's elevation)
  - close ×
- Selected tab: surface + `--e2`. `+` adds a tab.
- Right side: the search field (340 wide, 30 high) "Charts, vargas, periods, dates" with `⌘ K`. Its text span is
  `flex: 1 1 auto; min-width: 0; white-space: nowrap; text-align: left`; the key group is `flex: none`. (A bare
  `.cmdk span { flex: 1 }` also matched the key group, split the width in half and wrapped the placeholder: the
  wrap audit, §8, now catches that class of bug.)

### Chart header
- **Identity row** (44):
  - `h1`: Source Serif 4, 500 21/24
  - sub line: Devanagari lagna (`कर्क लग्न`), then `Lagna Karka 19°24′ · Moon Āśleṣā 1` (the reference drawing; the app
    writes `Lagna Karka कर्क लग्न 19°24′ · Moon Āśleṣā 1`, §5 Gloss order)
  - `Born`: `Sun 23 Aug 1987 · 04:52:00 IST · UTC+05:30 · Śanivāra, before sunrise`
  - `Place`: `Chennai, Tamil Nadu, IN · 13°05′16″N 80°16′42″E · 6 m`
  - right-side chips: `Time ±15 min` · `Lahiri 23°41′04″` · `Parāśarī-Lahiri v1 ⌄`
- **View bar** (36): nine sections `1 Overview … 9 Notes n`, each with a kbd digit (`aria-keyshortcuts="1"`, title
  `Overview (1)`). Compact tier: the keycaps go (the digit stays in title and `aria-keyshortcuts`) and the tab pads
  9 / 9; that frees 207 px, which is what the Daśā right side (system segmented + Sibling + Level + Now) needs at
  1280 with room to spare. The right side is contextual:

| Section | Right side |
|---|---|
| Overview | style segmented (North / South / East) · `Lens None L` · density segmented (Practitioner / Research) |
| Daśā | system segmented (Vimśottarī / Yoginī / Aṣṭottarī / Cara) · `Sibling ← →` · `Level ↑ ↓` · `⌖ Now N` |
| Vargas | style segmented · Grid / Matrix segmented · `Scheme Parāśara ⌄` |

### Chart card (slot)
- Panel `--r-md` with `--e1`, plus the slot header:
  - r1 (22): key + IAST + Devanagari on the left, method on the right (`whole sign`, `from Moon`, `Parāśara · chara · sthira · dvi`). In chips mode, r1 is instead a varga chip row `D1 D9 D10 D7 D60 ⌄` with the name on the right.
  - The method is one line (`nowrap`, ellipsis only as a fallback, full text in `title`). Its prefix is its own span
    (`.m-pre`, `Parāśara · `); the compact tier drops it (the Vargas view bar's Scheme control names it), leaving
    `chara · sthira · dvi` in the 273 px header at 1280. In chips mode the compact tier drops the name's Devanagari
    (title keeps `Navāṃśa नवांश · Parāśara · chara · sthira · dvi`): chips 177 + `Navāṃśa` 51 fit 273, where 282 did not.
  - r2 (15): caption `Lagna Cn 19°24′ · lord Mo in 1 · Moon in 1`. It is a single non-flex span with ellipsis.
- Then the chart, drawn at mount at its measured edge (§4.1: s = 324 at 1440, 270 at 1280), then a visually hidden
  `<ol>` mirroring the chart (`srList`).

### Legend
- One line, 18 high, under the slots. It has eight keys:
  - `As` Lagna
  - `Mo` lagna lord (1.5 px underline, as in the chart)
  - `Ve^C` R retrograde · C combust
  - `↑↓` exalted · debilitated
  - focus bhāva swatch
  - hatch "full dṛṣṭi · D1, Candra"
  - ④ Moon's sign
  - `Ve 5°` degrees truncated
- It never carries a right-side note. It is omitted in Research density.
- It explains only what the slots draw: the degrees key (`.lk.deg`) is hidden when the canvas's charts are in a size
  class without degrees (`.canvas[data-deg='0']`, S and XS, i.e. every compact-tier window). That is also what makes
  the legend fit at 1280 (804 px of keys in 906).

### Planet table
- `table-layout: fixed`, rows 24, header 28, text 12/16 (Research: rows 22, header 24).
- Columns:

| Column | Content |
|---|---|
| Graha | abbreviation + IAST, English in `title` |
| Rāśi | abbreviation + IAST |
| Longitude | right-aligned, truncated d°m′s″ |
| Ruler | (Research only) 0–30° in-sign ruler |
| Nakṣatra · pada | |
| Lord | |
| Bhāva | right |
| Dignity | IAST word (`Mūlatrikoṇa`, `Svakṣetra`, `Adhiśatru`); the English (`own sign`, `great enemy`) in `title` |
| State | tags `C`, `R`, `Yd won` / `Yd lost`, `Vg` |
| Kāraka | |
| Owns | |
| D9 | sign + IAST |
| Motion / day | signed d°m′s″ |

- Column widths:
  - Practitioner `[120,100,90,146,38,48,112,100,52,60,100,*]`
  - Research `[104,92,86,96,128,40,44,108,92,52,52,90,*]` (Graha 104 fits `Ma Maṅgala`; Lord 40 and Kāraka 52 fit their headers)
  - Each `<col>` carries both widths (`style="--w:120px;--wc:112px"`); `.ptable col { width: var(--w) }`.
  - **Compact tier:** Motion / day (`.mot`: its `col`, `th` and `td`) goes (the inspector's Motion row states it)
    and `--wc` applies. Practitioner `[112,92,86,140,38,48,100,92,52,56,96]` (912), Research
    `[92,80,78,98,128,38,46,86,84,50,46,90]` (916). The table at 1280 is 922 px, and fixed layout spreads the rest
    proportionally (at 1366, 1008 px). Each width is ≥ its column's widest content at 1440 (Practitioner needs
    `[85,73,72,126,36,45,79,77,49,43,77]`; Research adds the 97 ruler).
- The table is `width: calc(100% + 16px); margin: 0 −8px`, and the first and last cells pad 8 px, so text aligns
  with the card's content edge while the selection wash runs to the card's inner edge.
- Selected row: `--accent-wash` plus a 2 px accent **inset box-shadow** on the first cell. Nothing else changes, so
  the row's text does not shift when it is selected.

### Sky strip (Research)
- A 360° ecliptic band divided into 12 signs, with a dot per graha at its true longitude; height shows ecliptic
  latitude. Labels are packed below without overlap (≥ 1 px apart). Lagna uses the saffron text.
- `.sky` is 46 px: a 45 px content grid (`SKY` in components.js) plus its 1 px bottom rule. The SVG is exactly the
  content box (an SVG taller than its box once put the labels' baseline on the rule).

| y (px) | Part |
|---|---|
| 9 | sign labels baseline (500 9.5; ink 2–9; lagna sign 600 saffron) |
| 3–31 | sign boundaries; lagna line 12–31; focus nakṣatra band 12–31 |
| 21.5 | ecliptic (1 px), nakṣatra ticks 19–24 |
| 21.5 − lat × 1.15 | graha dot (Su r 3, Mo 2.7, others 2.1), clamped to ±6 px; a clamped dot says so in its `<title>` |
| → 30.5 → 32 | lead: down to 30.5, then a kink to the label centre at 32 |
| 41 | graha labels baseline (600 10; ink 33.7–41), **4 px above the rule** |

- Audited like the lanes (`sky: …` errors): every boundary, tick, lead, the lagna line **and the bottom rule** are
  tested against every label box (Liang–Barsky); no dot (or focus ring) touches a label; labels never overlap or leave
  the strip; the strip's content height must equal the grid's 45 px. `__verify.sky = {lines, texts, dots}`.

### Time bar (48, always visible)
- MD / AD / PD chain: `MD Ve until 2028-10-26`. Each level is a 30 px column (`display: flex; flex-direction:
  column; justify-content: center`) with its elapsed underline directly under the text.
- **Compact tier:** each level stacks `MD Ve` over `until 2028-10-26` (`.row` becomes a two-column grid, `.until`
  spans it; a wrapping flex row would still report its one-line max-content width), 36 high, padding 9: 110 px a
  level instead of 156, so the chain is 342 px, not 479. The life ribbon takes the freed width at 1.5 : 1 (not
  1.35 : 1): at 1280 it draws at W = 345 (343 at 1440), above the 339 its MD labels need at 9 px, so Ke, Su and Ma
  stay labelled (§4.7 rule 8); the 24-month strip draws at 230 (255 at 1440).
- The strips are `contain: inline-size` (§2.3 Shell): their SVGs, drawn at the strip's measured width, are never
  part of the bar's min-content.
- Both strips share **one vertical grid** (`TB` in `components.js`) inside the 47 px content box:

| y (px) | Life ribbon | Next 24 months |
|---|---|---|
| 10.5 | caption baseline `Life · Mahādaśā` (9 px) | caption baseline `Next 24 months · changes` (9 px) |
| 13–16 | now-pin head (7 × 3) | — |
| 14–33 | birth line (1 px); now-pin stem (2 px) 16–33 | — |
| 16–30 | Mahādaśā band (labels on baseline 26.5) | — |
| 21 | — | change labels (600 10 key + 500 level), centred on their glyph, clamped to the strip |
| 28 | — | axis, change markers, now chevron; month ticks 26–31 |
| 43.5 | years `1987 · 2026 · 2121` | months, ISO `2027-06 · 2027-12 · 2028-06` (the Daśā-lane grammar) |

- Life ribbon (flex 1.35; compact 1.5): Mahādaśā segments, pre-birth hatch, the current MD outlined in accent (`.cur-o`, drawn
  after the lane outline), birth tick, **now pin** (§4.7 rule 2: the same pin as the Daśā lanes, so the outlined Ve MD
  is never read as two boxes). An MD label the stem would cross gets the knock-out chip.
- Next 24 months (flex 1):
  - diamonds: MD 5, AD 4.2 (filled), PD 3 (hollow)
  - **clusters**: events whose diamonds would touch (centres closer than sᵢ + sⱼ + 2) merge into one glyph that
    shows the highest level (MD > AD > PD) and, when it holds more than one change, a **stacked** hollow diamond
    3 px behind-right. Stacking adds no height, so it never reaches the label row. The `<title>` lists every member
    (`AD Ve › Ke · 2027-08-27`). `auditMarks` fails the page if two glyphs touch.
  - labels sit on their own row above the markers (never beside them, where PD glyphs left no room). Priority MD,
    then AD, then the next change; a lower-priority label within 6 px of a placed one is dropped. An unlabelled
    MD or AD is an error.
- Now pill: `● Now 2026-12-07 10:48 IST N`. The place goes in `title`.
- ← → step buttons.

### Daśā explorer
- **Lanes panel.** Header: `Vimśottarī विंशोत्तरी`, followed by fact chips:
  - Seed Āśleṣā 16.60% elapsed
  - Birth balance Me 14y 2m 3d
  - Year 365.256363 d sidereal
  - MD · AD engine, PD derived
  - Times IST UTC+05:30

  Compact tier: Year (`.f.yr`) goes; the status bar states the same year. The fact line is then 698 px, in the 747
  the header leaves at 1280.

  Below the header are three lanes (Life/Mahādaśā, Ve MD/Antardaśā, Me AD/Pratyantar). Each has an axis above it and a funnel below that zooms into the running child. The current segment keeps its lane fill and gets a 1 px accent outline (`.cur-o`, drawn after the lane outline so its top and bottom edges are whole) and a bold accent key. Now is the **now pin** in every lane (§4.7 rules 2–3): a 2 px stem with a 7 × 3 head, 3 px past the lane top and bottom, drawn over the outline. Labels stay at their segment's start; `2026-10` under the Ju PD sits on a knock-out chip and the stem passes behind it. The now label reads `now 2026-12-07 10:48` on the deepest axis, centred over the head; the year `2026` heads the Life lane's pin; the Ve MD axis drops its `2027` tick where the head stands.
- **Tree** (treegrid). Columns:
  - Period `minmax(150,1fr)`, Level 36, Lord natal 70, Start 114, End 114, Duration 82, Age at start 96, Status 74, Within parent 96, Source 50
  - compact tier: Period `minmax(140,1fr)`, Level 32, Lord natal 60, Start 112, End 112, Duration 70, Age at start 76,
    Status 64, Within parent 80, Source 44, column gap 10: 908 px with padding, in the 929 the tree has at 1280.
    Every column keeps its widest content (`[131,28,53,110,110,62,70,60,71,40]`), so no column is dropped.
  - rows 24, header 28
  - the header and the running MD and AD rows are sticky (top 28 / 52) with a 1 px rule and a soft shadow
  - `scroll-padding-top` equals the pinned height, so snapped rows never hide under the pins
  - on open, the row after the pinned AD sits flush under the pins

  Status values:

| Status | Shown as |
|---|---|
| past | `past`, faded to text-3 / text-4 |
| running | `running` (500) |
| now (PD) | `NOW` tag |
| future < 365 d | `in N d` |
| future ≥ 365 d | `in Xy Ym` |

  Within-parent is a mini bar with a now tick. Source is `engine` or `derived`.

### Inspector (320)
Focus header: `Focus Graha | Bhāva | Period · Clear esc`. Sections are separated by `--line-faint` and padded 12/16. `kv` uses a 76 px label column with row-gap 5.

- **Graha:**
  - hero: the Moon porthole for Mo, otherwise a combustion dial (orb ring, Sun at the centre, graha at its true elongation)
  - **Moon porthole** (`moonDisc`; 16 tabs, 28 library rows, 56 hero): the unlit disc `--moon-unlit` with a 1 px
    `--moon-rim`, the lit part `--moon-lit`, never stroked, so the lit sliver is the brightest thing in the glyph in
    both themes (dark adds a blurred copy for glow in the hero). A crescent, or a gibbous Moon's dark limb, never draws
    thinner than `MIN_SLIVER` = 1.5 px (k is raised to 1.5 / 2r); exact new and full Moons stay exact. The true
    fraction is in the aria-label and the caption (`Waning · 2.1% lit at birth`).
  - `Candra चन्द्र Moon` / `Cn 18°52′51″` / `Waning · 2.1% lit at birth`
  - kv: Bhāva, Nakṣatra, Dignity (IAST, then the English in muted lowercase: `Svakṣetra own sign`), Kāraka, Motion, Latitude, From Sun, Yuddha, Avasthā
  - **Related** chips: Bhāva, Aspects, Star lord, Dispositor, Owns, MD span. The note line states full dṛṣṭi truthfully, and partial dṛṣṭi as "partial, not drawn".
  - **Why Āśleṣā 1?** — a three-step derivation with a pada ruler. Marker lines (Mo, As) are **continuous**; each
    pada label moves to the part of its band the markers leave free (centre, then the left half, then the right
    half) and clears every marker by ≥ 3 px, else the page fails.
  - **Notes.**
- **Bhāva:**
  - numeral hero (`.hnum`: 56 px sunken disc, display numeral) `10` / `Karma bhāva house 10` / `Ar Meṣa मेष` / `madhya Ar 20°16′ · Śrīpati`
  - kv: Lord, Occupants, Full dṛṣṭi, Partial ("not drawn"), Sarvāṣṭaka (bindus and the mean), Span, Chalit
  - Related; Keyboard help; Notes ("anchored to bhāva 10")
- **Period:**
  - `Ve › Me › Ju NOW` / "Pratyantardaśā of Guru in Budha / Śukra"
  - Starts, Ends + countdown, Duration + % elapsed, Remaining ("3m 9d on the calendar"), plus a progress bar
  - **Derivation**, three parallel steps, each tagged with its source:
    1. `Mahādaśā Ve engine` · `2008-10-26 → 2028-10-26 = 20y 0m 0d`
    2. `Antardaśā Me in Ve engine` · `2024-10-26 → 2027-08-27 = 1034.89 d`
    3. `Pratyantardaśā Ju in Me derived` · `1034.89 d × 16/120 = 137.98 d` · `AD length × Ju’s 16 of 120 years` · `year 365.256363 d · sidereal`
  - **Between the lords:** n/m, natural, compound, star lords
  - Notes; Next changes; Lords in natal

### Command palette (⌘K)
- Width 800, top 92, r 12, `--e4` over the scrim. The background is translucent (dark `rgba(20,26,40,.94)`, light `rgba(255,255,255,.96)`) with `backdrop-filter: blur(18px) saturate(1.2)`. The query field is 56 high, with the scope toggle `in Ananya Rao ⇥ all charts` on the right.
- Grouped results: Views, Charts, Commands. Each row has a 16 px icon, a title with the query match underlined, a muted detail and right-aligned kbd.
- The preview pane on the right shows:
  - title + scheme and the varga rule
  - the chart at 266 (S)
  - `Lagna Vi 14°01′ · lord Me in 2 · Ve ↓ Vi`
  - a degree grid of all ten (`.pgrid`: 2 columns × 5 rows, `grid-auto-flow: column`, so it reads As Su Mo Ma Me | Ju Ve Sa Ra Ke)
- Footer grammar: `↑ ↓ move · ↵ open · ⌘ ↵ new slot · Type 2031-05 to move the time cursor · new … creates a chart · > commands · esc`.

### Intake sheet (⌘N)
- Width 1140, top 52, r 14, over the scrim. The body is `minmax(0,1fr) 440px`.
- Fields use a 112 px label column with a hint under each label. Inputs are 32 high with a `--line-control` border; the focus ring is the accent plus a 3 px wash. Every input interprets as you type and echoes its reading:
  - Name: duplicate check
  - Date: hint "any format", echo `Sunday, 23 August 1987 · Gregorian`
  - Time: hints "any format" / "with uncertainty" (two lines, no orphan); input (112) plus an uncertainty segmented control (exact ±5 min ±15 min ±30 min ±60 min window unknown) at 28 high, with the echo line `04:52:00 IST · window 04:37–05:07 · source Hospital record`. A before-sunrise callout follows.
  - Place: offline gazetteer search with matches underlined and arrow and enter hints
  - Tags; Note (optional · private)
- The side panel has four parts:
  - **Resolved:** coordinates, zone, UTC instant ("previous day"), `LMT +05:21:07 8 min 53 s behind IST · reference only` (the offset to the nearest second, so the row adds up to IST), and checks
    - **An unknown birth time on a day the clocks change (SCOPE C164).** With the time unknown the chart is computed at
      a working moment (local noon by default), so no offset of the day is the birth's. In zone mode, where the civil
      day holds more than one UTC offset (its first and last instants differ in offset; where the engine gives no
      reading of an end, its length is not 24 h, the engine's `TIME_UNKNOWN` `windowSeconds`), the Zone row prints the
      offset at the day's first instant and at its last, each with its zone name, in time order and joined by the drawn
      arrow: `America/New_York UTC−04:00 EDT → UTC−05:00 EST` (New York, 2021-11-07), `UTC−05:00 EST → UTC−04:00 EDT`
      (2021-03-14). The two offsets carry the shared Varies mark (the dotted rule; heard with `, varies with birth
      time`), titled `The birth time is unknown: the clock’s offset changes over the birth date.` followed by the
      engine's sentence on the day (unknown-time UT-9: `The civil day 2021-11-07 lasted 25 h 0 min at this place (clock
      change).`). The LMT row prints the LMT offset, which holds all day, and its gap against each clock in the same
      order: `−04:56:01 56 min 1 s behind EDT → 3 min 59 s ahead of EST · reference only`. The time echo names the
      change, as a known time's window does (`the clocks change inside it`): `Birth time unknown · the chart marks every
      fact the time decides · the clocks change on this date · source …`. The ends come from the engine (D35):
      `resolveTime` of the date's 00:00:00 and 23:59:59 as clock times, the earlier of two readings at the start and the
      later at the end, and across a jump the reading after it at the start and the one before it at the end; each end's
      zone name is read at its instant, and an end the zone gives no name is written as its offset alone; where the
      engine gives no reading of an end, the Zone row names the zone alone and the LMT row gives no gap. A day on one
      offset (2021-11-08), a fixed offset and local mean time are plain: `UTC−05:00 · EST` and one gap. So is a date
      that a jump at midnight leaves shorter than 24 h on one offset (São Paulo 2018-11-04 runs from 01:00 to 24:00 on
      UTC−02:00), whose ends agree; the chart's `TIME_UNKNOWN` banner still says how long it lasted. Every figure of
      the two rows and of the mark's title is in the display's numerals, the title's as the banner sets the same
      engine sentence (display §4.4, `citedNumerals`): under Devanagari numerals `The civil day २०२१-११-०७ lasted २५ h
      ० min …`. Before, both rows printed the noon resolution's offset, zone name and gap as known (detail-QA r2-2).
  - **Live preview:** XS 204 chart plus kv
  - **Sensitivity:** D1 lagna, D9 lagna and Moon lanes across ±15 min; a window row reading `04:37 04:52 05:07`; a separate D9-changes row with `04:40:14` and `04:54:33` and caution ticks
  - A plain-language sentence, then a caution callout. For this birth (±15 min, from the chart's own record) they read:
    - `Within ±15 min the D1 lagna (Karka) and the Moon’s nakṣatra (Āśleṣā 1) hold. The navāṃśa lagna does not: it is
      Vṛścika before 04:40:14 and Makara after 04:54:33.`
    - `Read D9 and finer vargas with caution until the time is confirmed — the D9 lagna changes 2 min 33 s after the
      recorded time and the D10 lagna 6 min 1 s before.`
  - The callout names each boundary as the chart's banner does (astro-core §1.4.8 `VARGA_LAGNA_UNSTABLE`, `D9 2 min
    33 s after, D10 6 min 1 s before`), so a distance has one format on every screen. The reference's `only 2.5 min
    from a D9 boundary` is replaced by it.
  - A window the chart does not record is the Settings default, and both lines call it assumed. With the default ±5 min
    the sentence opens `Within the assumed ±5 min`, and the banner reads `Varga Lagna changes within the assumed ±5 min
    birth-time uncertainty: D9 2 min 33 s after`.
  - Every other place that names the window says where it came from in the same words, from the engine's
    `sensitivity.uncertaintySource` (astro-core §1.4.6), never a fixed word: the inspector's Birth time head (S1) reads
    `recorded ±15 min` for a window the chart records (`chart`) and `assumed ±5 min` for the Settings default
    (`settings`), so the head never calls a window recorded that the banner beside it calls assumed.
- Footer: lock, "Stored encrypted in your vault", Cancel esc, `Create chart ⌘ ↵`.

### Small parts

**Segmented control.**
- Track `--bg-sunken`, 1 px line, padding 2, r 7.
- Items are 24 high (28 inside a form row), padding 0 9, 500 12.
- The checked item is raised: `--bg-raised` in dark, `#fff` in light, with `--e2`.
- `role="radiogroup"` with `aria-checked`.

**Chips, tags and kbd.**

| Part | Spec |
|---|---|
| chip | 24 high, r 5, raised, 1 px line |
| tag | 17 high, r 3, sunken, 1 px line-strong, 600 10.5 |
| kbd | 17 min, r 3; chords grouped in `.kbds` (gap 2) |
| NOW tag | 16 high, accent text, accent-line ring |

**Toast.**
- Bottom-right of the canvas, 18 px above the time bar, clear of the inspector. 38 high on overlay with `--e3`.
- Contents: ✓ (`.toast > .ico`, `--positive`), the message with the object in bold, and an `Undo ⌘ Z` action in accent. `role="status"`.
- Auto-dismiss after 6 s, paused on hover or focus.

**Empty state.**
- A sunken well with a 1 px faint ring, an icon and one sentence that names the key, e.g. "No notes on bhāva 10 yet. Press ; to write one; it stays attached to this bhāva in every view."
- Errors use the same shape with `--negative` icon and text, and always say what to do next.

**Callouts.** `--caution-wash` (opaque OKLCH) plus a 35 % caution ring, an icon and one or two sentences.

**Gloss order.** In a Latin label mode a Sanskrit name comes first and its Devanagari follows as a quiet gloss, as in
the limb list (`Viśākhā विशाखा`) and the panel titles (`Rāśi राशि`, `Navāṃśa नवांश`).
- The app keeps this one order on every line, the head lines included. The vāra line reads `Somavāra सोमवार · Chennai
  · sunrise 06:22 Hindu geometric` (U5.md §4). The chart header's sub line reads `Lagna Karka कर्क लग्न 19°24′ · Moon
  Āśleṣā 1`.
- The reason is the cohesion review: the same vāra showed in both orders on one screen (Pañcāṅga at 1440: `मङ्गलवार
  Maṅgalavāra` in the head, over `Maṅgalavāra मङ्गलवार` in the Vāra row).
- The reference draws those two head lines Devanagari first: Today's `सोमवार Somavāra` (§Home) and the Chart header's
  `कर्क लग्न` before `Lagna Karka` (§Chart header). Those drawings, and the two spec lines that quote them, are
  recorded unchanged and marked there as the reference; the app does not follow them. It writes the one order above on
  every line, and there is no second rule. Changed 2026-12-09 (Wave 2A engine QA): this note called the reference's
  order "deliberate and kept as drawn", which read as a second rule against §Home and §Chart header.
- In Devanagari mode there is no gloss, because the name is already Devanagari. Devanagari runs are tagged `sa-Deva`
  and IAST runs `sa-Latn` (display §11.2).

### Home
**Layout.** Sidebar 224, centre `minmax(0, 1fr)`, Today 404.

**Compact tier: icon rail.** The sidebar becomes a 56 px rail, so the centre is 820 px at 1280 (812 at 1440) and the
library list, prep brief and lanes keep their reference layout (without the rail the name column of the list fell
to 14 px). Items are 36 × 32 icon buttons; the label (`.sb-t`) is visually hidden but stays the accessible name;
counts and shortcuts move into `title` (`All charts · 2`, `Sky now (⌘⇧N)`); the eyebrows and the Home place card go
(Today names the place); the Tags group collapses to one `Tags` button (`.sb-rail`, title `Tags: client 1 · sample 1`);
groups are split by a 1 px `--line-faint` rule; Trash stays pinned to the bottom.

**Sidebar:**
- All charts / Recent / Pinned / With notes
- Tags
- Sky now `⌘ ⇧ N`
- Trash, in its own group pinned to the bottom (`.sb-group.sb-end`: `margin-top: auto`, 1 px top rule), directly
  above the Home place card. It is separated from the working lists, as in every desktop library.
- a Home place card

**Centre:**
- **Library:**
  - Source Serif title, search with filter chips (`md:ve`, `lagna:cn`, `⌘ L`)
  - list grid `30 · minmax(0,1fr) · 146 · 128 · 204`. A row shows:
    - Moon porthole
    - name / place · tags (ellipsis)
    - date and time / weekday · UTC offset · `±15 min`
    - lagna / Moon nakṣatra
    - `Ve › Me › Ju · AD to 2027-08-27` with an AD progress bar
- **Prep brief:** XS 196 North chart with a 2-line caption. It shows Vimśottarī now (MD / AD / PD with end date, `… left` and elapsed bars), Next changes (`in 99 d`), Birth pañcāṅga and a States row.
- The library column is a flex column whose fixed blocks are `flex: none`; only the lower row (`.home-lower`)
  flexes. (Default shrinking had cut 14 px off the prep brief and its States row without any overflow showing:
  the squeeze audit, §8, now fails such a page.)
- The lower row is two columns (1.35 fr · 1 fr). Each column is a flex column with `flex: none` headers; its
  list (`.act-list.fill`) takes the remaining height, and the rows share it (`flex: 1 0 auto`), so the two
  columns end on the same line as the Today panel and no empty band is left at the foot of a list.
- **Daśā activity:** lanes from −90 d to +180 d with the same clustered markers as the time bar. Labels try the
  right side first, then the left, never touch a diamond or the now line, and carry a 4 px `--bg-surface` knock-out
  so month gridlines stop short of them. Month labels start 3 px after their tick and are dropped (not clipped)
  if they would end within 4 px of the panel edge; the year shows only at January. The key is laid out by measured
  width (◆ MD · ◆ AD · ◇ PD · stacked = several · faded = passed) and fails the page if it overruns.
- **Coming up** (`act-h sub`, its own header: "next 180 days · all charts"): the next three changes across all charts within 180 days, `in 30 d`.
- **Recent** ("this device"): the activity log, then a footer row `Activity log → ⌘ ⇧ A`.

**Today:**
- `● 10:48 IST`, the date in display type, then `सोमवार Somavāra · Chennai · sunrise 06:22 Hindu geometric` (the
  reference drawing; the app writes `Somavāra सोमवार · Chennai · …`, §5 Gloss order).
- **Day scroll** from sunrise to next sunrise. Lanes: Tithi, Nakṣatra, Yoga, Karaṇa (with `Bhadrā` / `Kṣaya` tags: the limb list's word and casing on an outlined chip, 600 8.5), **Avoid** (Rāhu, Yama, Gulika as hatched blocks with knocked-out initials inside) and **Favour** (Abhijit as an outline, labelled to the right). Here the now line is a 1 px rule through all six lanes, breaking around every label; it can never be read as a segment edge because its pieces run, as one line, far past each current segment's
  1 px outline (§4.7 rule 11). Labels never move to clear it: that would misplace them in time.
- The day bar's night half uses `--night-band`.
- Limb list: Horā, Tithi, Nakṣatra (main `Viśākhā विशाखा · lord Ju`, sub `pada 4 since 09:14 · then Anurādhā`),
  Yoga, Karaṇa (tags `Bhadrā`, `Kṣaya`), each with its end time and "ends". An end past midnight reads on the
  day's own clock as `04:13 +1d`; the full date and zone go in `title`.
- Kālas: `passed`, `now`, `in 2h 36m`, `in 49m`.
- **Choghaḍiyā**: header `now Roga until 12:00 · then Udvega`; two rows of eight cells keyed by a 14 px sun and
  moon glyph (titled Day / Night). Names are IAST (Amṛta, Śubha, Lābha favour: outlined; Cala neutral: plain;
  Roga, Kāla, Udvega avoid: hatched with knocked-out text); the running cell has a 1.5 px accent ring. Every name
  must fit its cell with 2 px each side, else the page fails (a word gutter left `Udvega` 4 px short at 404 px).
- Calendar lines (four, each one line, never split mid-item): month amānta · pakṣa · ṛtu · ayana /
  `Sunset 17:38 · day 11h 15m · night 12h 44m` / Moon since · Sun / Śaka · VS · Kali.
- The panel is a flex column with `justify-content: space-between` and `flex: none` children, so the spare height is
  shared between the sections and the last line ends on the library's bottom line (padding 16 / 20 / 14).

### Vargas (08)
- A 6-column grid (`repeat(6, minmax(0, 1fr))`) of 16 charts at s = 200 (XS), each drawn at mount at
  `min(200, ⌊cell − 2⌋)` (§4.1). s = 200 is this grid's floor: at 199 the D7's five grahas in bhāva 5 no longer pack
  (`verify: … D7 north s=199: overflow chip used`), so the compact tier closes the column gap to 8, keeping a 1280
  cell at 203.3 px. The 202 px header and side cards are `min(202px, 100%)`. Each cell title is `D7 Saptāṃśa` with the scheme on the right (`odd self · even 7th`, `1·5·9`, `Ar · Le · Sg`, …).
- Two 202×202 cards (the grid row is 224 = 20 title + 202 card + 2, so a card can never grow; it must pack):
  - **Vimśopaka:** bars on a scale of 20, with ticks at 5 · 10 · 15; footer "Parāśara weights · ticks every 5" (one line, audited)
  - **Same sign as D1:** a 16-cell strip per graha, with the count; footer `M matrix: every varga sign`
  - **Packing.** No flex gap: rows sit at a fixed pitch (Vimśopaka 22, Same sign 16), every child is `flex: none`,
    and the 15 px foot is pinned to the bottom (`margin-top: auto`). Budget inside the 8 / 12 padding is 186 px:
    7 × 22 + 15 = 169 and 10 × 16 + 15 = 175. The foot's key cap is text height (15, `vertical-align: top`), never
    taller than its line. (With a 6 px gap and 15.5 px rows the Same-sign card needed 248 px in 202: flex shrinking
    squeezed every row to 11.4 px and cut the `M` cap and the descenders of the foot, with no overflow showing.)
- **Matrix view** (`M`, Grid ⇄ Matrix):
  - A table with 10 rows (As, Su … Ke) and 16 varga columns plus Vimśopaka. Each cell holds the sign abbreviation, a dignity arrow where one applies, and an outline when the sign equals D1 (vargottama-style).
  - The first column and the header are sticky.
  - Arrow keys move cell by cell. Enter opens that varga in the focused slot, and ⌥1–3 opens it in a chosen slot.
  - Hovering a column highlights that varga's chart in Grid.
  - Same tokens and tnum. Colour is not used for dignity.

---

## 6. Interaction, keymap, focus, a11y

| Key | Action | Key | Action |
|---|---|---|---|
| ⌘K | palette | ⌘N | new chart (intake) |
| ⌘L | library search | ⌘1–9 | switch chart tab |
| 1–9 | view section | N | time cursor to now |
| L | lens | M | varga Grid ⇄ Matrix |
| Tab | next region (one stop per chart) | ← → ↑ ↓ (chart) | move between bhāvas |
| Enter | focus bhāva / open row | esc | clear focus / close overlay |
| ← → (Daśā) | sibling period | ↑ ↓ (Daśā) | level up / down |
| ; | add note to the focused object | ⌘Z | undo (toast action) |
| ⌥1–3 | open the palette result in slot n | ⌘⇧C / ⌘P | copy chart SVG / add to report |

**Focus model:**
- The app has one *focus object* at a time: a graha, a bhāva or a period. The inspector, the charts (pill, fill, hatch, dimming), the tables (selected row) and the time bar all reflect it.
- `esc` clears it.
- Keyboard focus is separate from the focus object and always visible: `:focus-visible` shows a 2 px accent outline at offset 2.
- Each chart is **one Tab stop** (roving tabindex over the 12 hit shapes). Arrows move the 4 px ring, Enter makes that bhāva the focus object, and the screen reader hears "House 10, Meṣa, lord Mars in house 2, Jupiter retrograde 6°01′".

**Accessibility:**
- Every chart has `role="group"` and `aria-roledescription="chart"`, with a label giving the style and Lagna. A visually hidden `<ol>` gives a spoken reading of every house, using the same text as "Copy chart as text".
- Spoken degrees never use °′″ (`spokenDeg`).
- Lanes and ribbons are `role="img"` with a full aria-label, or `aria-hidden` when the same data is in an adjacent table.
- The tree is `role="treegrid"` with `aria-level`, `aria-expanded` and `aria-selected`.
- Segmented controls are radiogroups.
- Toasts are `role="status"`. Sanskrit is tagged with `lang`.
- Hit targets are ≥ 24 px (tabs 30, buttons 26–28).
- The prefers-contrast and prefers-reduced-motion media queries are honoured.

---

## 7. Port map (prototype → React)

Target paths follow the current tree. Names marked * are new files.

| Prototype | React |
|---|---|
| `jyotish.css` tokens §2 | `src/renderer/src/styles/tokens.css`* (CSS custom properties, unchanged names) + `theme.ts`* (scheme switching) |
| `jyotish.css` components | colocated `*.module.css` per component below |
| `core.js` `splitZodiacal dms dm dmIn absDms truncFixed coord wall fDate fTime fDT fOffset fPanTime durYmd fDur calDiff fCal civilDays fHM fHMS spokenDeg` | `src/shared/format.ts` (exists; keep truncation semantics; add `civilDays`, `fHM`, `calDiff`) |
| `core.js` `houseOf vargaPos markers isRetro isCombust ownedSigns related relatedHouse relPos moonPhase birthDay sameAsD1` | `src/renderer/src/model/facts.ts`* |
| `core.js` `subdivide childrenOf at chainAt changesAfter changesBetween` | `src/renderer/src/model/dasha.ts`* |
| `core.js` names (`GR SIGNS NAK VARGA DIGNITY tithiName karanaName …`) | `src/renderer/src/model/labels.ts` (exists) |
| `chart.js` `tw` / metrics | `chart/metrics.ts`* (build-time Inter advance tables; same API) |
| `chart.js` `sizeClass snapStroke snapBase` | `chart/sizeClass.ts`*, `chart/snap.ts`* |
| `chart.js` `NV NH SOUTH_CELL EAST` | `chart/geometry.ts`* |
| `chart.js` `chordAt bandInterval inConvex distribute pack tokenWidth` | `chart/pack.ts`* (pure; unit tests use §4.4 vectors) |
| `chart.js` `chartTokens` | `chart/tokens.ts`* |
| `chart.js` `renderRows northChart southChart eastChart chart` | `chart/ChartRows.tsx`*, `chart/NorthChart.tsx`*, `SouthChart.tsx`*, `EastChart.tsx`*, `Chart.tsx`* |
| `chart.js` `audit` (verify) | `chart/verify.ts`* (dev + E2E; throws in tests) |
| `chart.js` `chartText houseLabel` | `chart/chartText.ts`* (sr list + copy as text) |
| `icons.js` `IC` | `components/Icon.tsx`* |
| `components.js` `toolbar` | `components/Toolbar.tsx`*, `components/ChartTab.tsx`* |
| `components.js` `chartHeader seg` | `components/ChartHeader.tsx`*, `components/ViewBar.tsx`*, `components/Segmented.tsx`* |
| `components.js` `timebar renderLifeRibbon renderChanges24 TB` | `components/TimeBar.tsx`*, `LifeRibbon.tsx`*, `Changes24.tsx`* (one shared grid constant) |
| `components.js` `clusterMarks markGlyph auditMarks clusterTitle MK_SIZE LVL_RANK` | `components/changeMarks.ts`* (time bar + activity lanes) |
| `components.js` `nowPin pinChip PIN segHitsBox` | `components/timeline/nowPin.ts`*, `components/timeline/audit.ts`* (Daśā lanes, life ribbon, sky strip) |
| `core.js` `kbds` | `components/Kbd.tsx`* (`<Kbd keys={['⌘','K']}/>`) |
| `components.js` `statusbar` | `components/StatusBar.tsx`* |
| `components.js` `slotPanel captionOf srList legend` | `components/ChartCard.tsx`*, `components/ChartLegend.tsx`* |
| `components.js` `planetTable planetRuler stateTags dignityCell renderSky SKY` | `components/PlanetTable.tsx`*, `components/SkyStrip.tsx`* (one grid constant) |
| `components.js` `insHead inspectorGraha inspectorHouse notesSection relWord` | `components/inspector/{Inspector,GrahaInspector,HouseInspector,NotesSection}.tsx`* |
| `components.js` `moonDisc MIN_SLIVER sunDial` | `components/MoonDisc.tsx`*, `components/SunDial.tsx`* |
| `components.js` `countdown leftCal zabbr` | `src/shared/format.ts` (`formatCountdown`, `formatLeft`) |
| `screens.js` `workspace` | `views/Workspace.tsx`* (Overview section) |
| `screens.js` `homeScreen libraryRow prepBrief renderActLanes` | `views/Home.tsx`*, `components/LibraryRow.tsx`*, `components/PrepBrief.tsx`*, `components/ActivityLanes.tsx`* |
| `screens.js` `todayPanel renderDayScroll renderChog` | `components/TodayPanel.tsx`*, `components/DayScroll.tsx`*, `components/Choghadiya.tsx`* |
| `screens.js` `dashaScreen renderLanes dashaInspector` | `views/Dasha.tsx`*, `components/Dasha.tsx` (exists; becomes the tree), `components/DashaLanes.tsx`*, `components/inspector/PeriodInspector.tsx`* |
| `screens.js` `intakeSheet renderSens` | `views/BirthForm.tsx` (exists; becomes the sheet), `components/Sensitivity.tsx`* |
| `screens.js` `palette` | `components/CommandPalette.tsx`* |
| `screens.js` `vargasScreen` | `views/Vargas.tsx`* (+ `VargaMatrix.tsx`*) |
| `screens.js` `MOUNTS afterMount runMount BY_WIDTH` | `hooks/useMeasuredSvg.ts`* (ResizeObserver + layout effect; re-draw only when the rounded width changes) |
| `components.js` `chartJob mountChart` | `chart/useChartEdge.ts`* (`s = min(ref, ⌊width − 2·inset − 2·pad⌋)` from the wrap's box; sets the size class on the canvas for the legend) |
| `screens.js` `sbItem` | `components/SidebarItem.tsx`* (label span stays the accessible name in the rail) |
| `jyotish.css` compact tier | the same `@media (max-width: 1439px)` block in each component's module; no JS breakpoints |
| `screens.js` `selfCheck typeAudit nowAudit hyphenAudit` + `tools/shootall.cjs` | `test/e2e/e2e.mjs` (exists): assert `__errors` empty, `__verify` clean, no clipped, wrapped or squeezed element, type audit clean, 8 screens × 2 schemes; plus a stylesheet lint test for the `font` shorthand |
| `tools/patch-inter.py` | `scripts/patch-inter.py`* run by the font build step; the app bundles `inter-latin-opsz-normal-tnumfix.woff2` |

---

## 8. Verification harness

`selfCheck()` runs after mount (exported as `J.selfCheck` so a test can re-run it after mutating the page). It checks:
- every sign, house and nakṣatra label against engine values
- `verify()` for every chart (§4.6) and the lanes audit (§4.7), including the marker audit and the label-fit
  checks of the time bar (`time bar: Su MD unlabeled`), the activity key (`activity lanes: key overruns`), the
  Choghaḍiyā cells (`choghaḍiyā: Udvega does not fit`) and the day scroll
- the **clipped audit**, on both axes: every data cell (`.ptable td, .trow > span, .kv dd, .limb .main, .act, .vcell-h, .lrow .who > *, .lrow .two, .slot-h .r2, .calline > div, .xcard .foot, .xcard .sd, .xcard .vb`) with `scrollWidth > clientWidth + 1`, or, when it hides overflow, `scrollHeight > clientHeight + 1`, is reported in `__verify.clipped` with its content and box sizes. Ellipsis is a fallback for user-entered names only; it must never trigger at the reference size. (An intentional overhang on an overflow-visible element, such as the now tick on a within-parent bar, is not a clip.)
- the **wrap audit**: single-line controls (`.cmdk > span, .btn, .sb-item, .sb-t, .tab, .facet, kbd, .tag, .chip,
  .eyebrow, .act-h > span, .h-note, .lvl, .ltag, .status > *`) whose own text nodes produce line boxes on more than
  one `top` are reported in `__verify.wrapped` and as errors.
- the **squeeze audit**: fixed, non-scrolling panels and their blocks (`.library, .today, .canvas, .dx-main, .sheet,
  .palette, .lib-list, .brief, .brief > *, .home-lower, .hl-col, .act-list, .act-lanes, .today > *, .timebar,
  .status, .toolbar, .xcard, .xcard > *, .lower, .sky`) fail when `scrollHeight > clientHeight + 1`. This catches
  flex shrinking, which clips content without any visible overflow. Children of a fixed-height card must also
  compute `flex-shrink: 0` (`squeezable: .sd in a fixed card must be flex: none`): a row that cannot shrink and
  does not fit overflows its card, which the squeeze audit then reports.
- the **shell audit**: `documentElement.scrollWidth > clientWidth` fails the page (`shell: page scrolls sideways by
  1 px at 1440`, the defect §2.3 Shell describes), and the **spill audit**: a chrome row (`.toolbar, .idrow,
  .viewbar, .slot-h .r1, .legend, .dx-head, .timebar, .chain, .status, .lib-top, .lhead, .lrow, .sidebar, .vcell-h,
  .bline, .today-h`) whose `scrollWidth > clientWidth + 1` fails (`spill: .r1 needs 282 px, has 273`: the chips-mode
  header at 1280 before its Devanagari stepped down).
- the **now audit** (`nowAudit`, §4.7 rule 11) and the **hyphen audit** (`hyphenAudit`, §2.2):
  `__verify.nowMarks`, `__verify.hyphen = {prop, bare, inDate, date}` (5.98 / 5.98 / 5.98 / 79.4 at 13 px).
- the **type audit** (`typeAudit`, `__verify.type = {tnumNodes, strokes, widths}`):
  1. lint: no `font` shorthand in any stylesheet rule or inline style, except `font: inherit` (I1);
  2. every rendered text node holding a digit computes `font-variant-numeric: tabular-nums` (270 nodes on Vargas);
  3. no SVG glyph carries a stroke unless it is a knock-out class (`.ko .oh .knock .knock-ds`): a stray stroke
     smears text into a blob;
  4. every chart token's rendered advance equals its `data-w` (the width the packer assumed) within 0.25 px
     (176 on Vargas).

Seeded failures confirm the audits fire: forcing the command-field text to wrap yields
`wrapped single-line control` plus `squeezed: .toolbar needs 49 px, has 43`, and capping the prep brief at 200 px
yields `squeezed: .brief needs 264 px, has 200`. Restoring the old side-card CSS (gap 6, 15.5 px rows, 17 px key cap)
yields `squeezed: .xcard needs 238 px, has 202` and, with shrinking allowed, `squeezable: .sd …` plus
`squeezed: .foot needs 15 px, has 11`; a 1 px lane-height line inside the current Ju PD yields
`now audit: .now at x 819 inside .cur-o matches its 1 px edge (overhang 0.5 px)`; sky labels on baseline 45 yield
`sky: border-bottom crosses “Ju”` (and the other nine); a lead ending at 35 yields `sky: lead crosses …`; loading the
unpatched Inter yields `hyphen audit: tnum hyphen 8.4 px bare, 8.4 px in a date; proportional 6 px`.

Width coverage: `tools/widthcheck.cjs final all 1280,1366,1440,1512,1600,1728 light,dark` must print `all clean`
(scrollWidth = clientWidth, nothing past the right edge, `__errors` empty), and `tools/resizecheck.cjs` must report
`mounts match a cold render` for 1440 → 1280, 1280 → 1440 and 1440 → 1366 on the workspace, Daśā, Vargas and Home
pages. Port both as E2E cases (Electron `setContentSize`).

Port it as an E2E assertion. `shootall.cjs` prints `{e: __errors, v: __verify summary, ov: scroll/client heights}`
for every page × scheme; `crop.cjs` writes 2x crops for visual review.

---

## 9. Fixtures (not engine output)

| Fixture | Where | Notes |
|---|---|---|
| **Gazetteer** (`APP.gazetteer`) | `data.js` | **Fixture.** Three offline rows (Chennai / Madras, Chengalpattu, Chennimalai) with lat, lon, elevation, tz and population. The real app ships an offline GeoNames-derived index. Prototype coordinates are display-only. |
| Clock `APP.now` | `fixtures.js` | 2026-12-07 10:48:00 IST exactly (05:18:00 UTC). The real app uses the system clock plus the time cursor. |
| Library tags, time confidence, pinned, home place | `fixtures.js` | vault data |
| Notes (`Ve › Me › Ju`, 2026-11-12, private) | `fixtures.js` | vault data |
| Activity log (Copied D9 as SVG; Overview · D1 Candra D9; Library verified · 2 charts recomputed, no drift; Daśā explorer; Vargas · grid) | `fixtures.js` | vault data. The engine and tzdb versions live in the status bar, not in the log. |
| `APP.sensitivity` | `data.js` | prototype computation (§3); the method string is shipped with it |
