# Instruments: the shared kit for Tier 1 prototypes

This folder implements INSTRUMENTS.md §1 (frames, ring kit, motion, selection, rule line, audits), building on the
prototype in `..`. It reads `../jyotish.css`, `../fonts/`, `../data.js` and `../js/*.js` and never changes them (one
recorded exception: see Read-only Observatory components).
`../js/screens.js` is never loaded because it runs its own `main()`.

| Path | What it is |
|---|---|
| `tools/gen.py` | Writes `data/*.js` from Swiss Ephemeris (the oracle in `oracle/py`), cross-checked against the engine JSON (`../data.js` CHART1, PANCH) |
| `tools/engine.mjs` | The engine side of `gen.py`: ChartResults from the app's own TypeScript engine (`src/engine`, read-only) for the polar and unknown-time states, and the label tables of `src/shared/constants/labels.ts` |
| `data/*.js` | Generated; do not edit. `INST.meta`, `INST.natal`, `INST.today`, `INST.slow`, `INST.sens`, `INST.labels` (`labels.js`), `INST.states.<key>` (`state-<key>.js`, `state-<key>-slow.js`) |
| `tools/gate.cjs` | **The gate**: every check for one page in one command (see Gate) |
| `tools/spec-values.cjs` | Ruling I3 for the spec: derives every reference-chart example value of `INSTRUMENTS.md` from `data/*.js` and fails if the spec states it differently |
| `instruments.css` | Card, rule line, companion and instrument SVG classes, motion and colour tokens A2–A5 |
| `js/kit.js` | `window.K`: frames, series, scene, ring kit, audits, motion, bus, inspector, rule line, shell |
| `_template.html` | The page skeleton to copy for a new `NN-name.html` |
| `00-kit.html`, `js/00-kit.js` | The ring kit on the reference chart, beside its D1 chart and graha table |
| `tools/shoot.cjs` | Screenshots each page × scheme × width × frame at 2x, and prints `__errors` / `__verify` |
| `tools/perf.cjs` | The gate's perf loads as numbers, page by page: first paint (p95 of 20 cold mounts) and the scrub and morph frame times, at 1440 and 1280 (see Measure) |
| `index.html`, `js/gallery.js` | The gallery: the ten Tier 1 pages in surface order (view bar and cards), each opening its page; `?scheme=light\|dark` |
| `tools/thumbs.cjs` | Writes `thumbs/<page>-<scheme>.png` (each page's canvas at 1440 × 900, at the query its gallery card opens: the page's declared `instrumentView` where it opens on the traditional view) and `thumbs/thumbs.js`; fresh storage and the gate's frozen clock. A page with `__errors`, or whose canvas does not draw the instrument its card names, is not shot |
| `thumbs/*` | Generated; do not edit. Re-run `tools/thumbs.cjs` after a page changes |

## Regenerate the data

```sh
# from the repo root, with the oracle's requirements installed (pip install -r oracle/requirements.txt);
# ephemeris files are read from resources/ephe
python3 -I docs/plan/design/prototype/instruments/tools/gen.py
```

The script needs `node` on PATH, `$JYOTISH_NODE`, or the repo's Electron. It
runs as Node to read `../data.js` and to compute ΔT with `scripts/deltat.mjs`.

It prints every cross-check (positions, Lagna, vargas, ashtakavarga, shadbala, daśā, pañcāṅga, the Hermite
error of each series, and transit events re-solved with their own ΔT). It exits 1 if any check fails;
`INST.meta.ok` records the result, and every page fails closed on it (the `Oracle n/n` check).

## Gate

```sh
node docs/plan/design/prototype/instruments/tools/gate.cjs <slug> [--quick] [--out dir] [--only checks] [--query k=v&…] [--dir pages]
```

One command. Exit 0: every check passed; 1: a check failed, or the selection ran no load, or a check named in `--only`
never ran; 2: a usage error (no slug, an unknown `--only` name, no Electron). Windows are hidden; each load gets a fresh
storage partition, a frozen clock (`Date`, I5; `performance.now` runs) and a stubbed clipboard. Output is a grouped
PASS / FAIL list with the load count of every check (the distinct failures with the loads they occur in), NOTE lines
for owner decisions, plus `<out>/report.json`, the PNGs and the worker logs (default out: `$TMPDIR/inst-gate/<slug>`).

- `--quick` (while fixing): the reference chart at 1440 and 1280, both schemes, 2x, and the keyboard focus sweep.
- Full (the evidence, 104 loads per view): every state (reference, `?chart=c2`, `?labels=hi`, reduced motion,
  `?chart=unknown`, `?chart=polar`) at the six DESIGN widths (1280 1366 1440 1512 1600 1728) × both schemes at 2x, the
  reference also at a true 1x raster (an offscreen window at device scale 1; the PNG size is asserted); the focus sweep
  in five states; T-DIR (`?style=south|east|north`, and `?wheelDir=` against the style); Increase Contrast
  (`prefers-contrast: more`); `?bare=1`; the collapse round-trip; T-IDLE (reference and unknown); the perf budget at
  1440 and at 1280 (R-F: first paint as the p95 of 20 cold mounts, a new window, partition and renderer each, never a
  reload; scrub and morph p95 over 121 steps, the median of 3 runs); the gate modes.
- **Views.** One probe load first reads what the page declares in `K.boot`'s options (`__verify.state`):
  - `instrumentView` (the query that shows the instrument when the traditional view is the default, I1): the whole
    plan, quick or full, runs again with that query, as its own loads (their names carry it, e.g. `ref view=strata
    1440 light 2x`);
  - `gateModes` (other modes that must be gated, each a query: `[{ mode: 'field' }, …]`): each gets the reference
    chart at 1440 and 1280 × both schemes × 2x, in the full gate only (`--only modes` selects them).

  A view or mode that `--query` already selects is not loaded twice. A default-view load that draws no instrument
  passes `verify`, `contrast` and `perf` only as a waiver that holds against the instrument view's own loads: the run
  fails unless a load of the declared instrument view audited an instrument (`no instrument was audited: …`), unless
  some contrast load resolved the tokens in a drawing (`no instrument drawing to resolve the tokens in, in any view`)
  and unless some perf load timed one (`no instrument to time in any view`). A page that declares no instrument view
  and draws none fails `verify` on every load.

  The probe fails closed. A probe whose worker died (no results) or whose load never became ready is tried once more;
  a second failure fails the run (`views`: the declarations were never read) and the plan holds the default view only.
  Every load also reports its own `__verify.state`, and `views` fails any load that declares an instrument view (or, in
  the full gate, a gate mode) that the plan never loaded, so a probe that read nothing, or read another declaration,
  cannot drop a view in silence. Cross-load findings are in `report.json` with the rest: a load's own in its result, a
  finding of the whole run in the result named `gate`.
- `--only a,b,…` runs only the loads that carry those checks. A name is any check the report prints (`errors`,
  `focus-sweep`, `T-DIR`, …), a job key (`sweep labels reduced tdir contrast bare collapse idle perf`), `base` (the
  plain state loads) or `modes` (the gate-mode loads). A check every load runs selects the plain state loads; `T-DIR`
  also selects the T-DIR loads. The selection applies in every view.
- `--query k=v&…` adds a query to every load (it is in each load's name; a job's own query wins).
- `--dir` is the folder holding `<slug>.html` (the self-test runs seeded copies from a scratch tree).

**Every load checks** (in report order):

| Check | What fails |
|---|---|
| `views` | the probe load failed twice (its worker died, or it never became ready); a load whose own `K.boot` declaration (`instrumentView`; in the full gate `gateModes`) names a view the plan never loaded |
| `ready` | `data-ready` never set (the page's `__errors` are reported with it) |
| `raster` | `devicePixelRatio` is not the load's scale |
| `errors`, `late` | `__errors` right after ready, and new ones ≥ 1.2 s later (a late timer, a resize mount) |
| `verify` | the `__verify` summary (overlaps, clipped, crossings, unregistered strokes, angle and time errors, nodes, scaled drawings), even when `__errors` is not empty |
| `audits` | an open card without `svg.inst`, an instrument never audited, empty `counts`, a non-numeric audit key, `eqChecked` 0 (T-EQ compared nothing), a circular frame without a measured direction, a circular frame no instrument registered, a mark whose `data-fr` names a frame the scene never registered (`S.frame`: T-ANG / T-TIME could not check it; the kit's own audit fails it too, so a time mark fails closed); a mark on a registered frame that the frame cannot read (it lacks the value that frame places, or has no point to read: see Frames and marks), and the kit's counters (`angChecked`, `timeChecked`, `hookChecked`, in total and frame by frame in `frameMarks`) fewer than the marks drawn on the frames (an audit that checked nothing, or a drawing the kit never audited); a frame's own `check(el)` stands in for the kit's reading only on a page frame of no built-in kind that does not turn |
| `data`, `state` | the state's cross-checks not ok; the page drew another state, or refused one it should draw |
| `T-STATE` | under `?chart=unknown`: any Lagna mark, an `As` row or token, the engine's noon Lagna or the noon longitude of an undetermined graha anywhere in text or attributes, a noon pāda in an undetermined graha's own text, instrument and companion disagreeing on lon, sign or nakṣatra, or an instrument giving one longitude for an undetermined graha |
| `text-10px` | text under 10 px as rendered (font size × the element's screen scale: SVG CTM, CSS transform, scale, zoom) in cards, instrument UI, rows, solo bars and the inspector's drawings (the workspace pāda ruler: the kit draws its labels at 10 px); a scaled `svg.inst`. The Observatory's chart markers (DESIGN §6.8.1) are a NOTE, not a failure (R-A): the companion chart's, and in the inspector an Observatory chart's and the chart legend's keys of them |
| `ellipsis` | any ellipsis or text cut by `text-overflow`, measured fractionally (a 0.5 px cut fails) |
| `clipped` | text cut by an `overflow: hidden / clip` box, or `svg.inst` text outside its drawing |
| `targets-24px` | a pointer target under 24 px and not spaced per WCAG 2.5.8 (cards, rows, instrument UI, solo bars, time bar); `aria-hidden` exempts nothing |
| `T-TRAD` | an instrument row with no `[data-min-w]` companion outside the card, a companion not visible (hidden, clipped, offscreen, covered) or narrower than its designed width, or a row switch that opens on the instrument instead of Traditional (not run under `?bare=1`) |
| `T-DIR` | the wheel direction measured from the drawn radial marks (`line[data-fr][data-lon]`, or `[data-count]` on a count frame: the sign of dθ/dλ on screen) is not the expected one (`?wheelDir=`, else the style's: South clockwise, North and East anticlockwise); the companion's style is not `?style=` |
| `spelling` | ruling 14 / I9 spellings (`ṃ` not `ṁ`, Viṃśottarī, saṃkrānti, Gocara, Ceṣṭā never Cheṣṭā / Cheshta, Brāhma muhūrta) in the page text and in the page's sources (an engine key such as `cheshta.method` is not text) |
| `grid-bounds` | R-D: a printed span of a fixed grid with a boundary one unit low: a range A–B (–, — or "to") in text, an element's text or an accessible attribute, or two angle-only labels side by side in one drawing (a ruler's ends), whose length is within one unit of a grid step (nakṣatra 13°20′, its half 6°40′, or a whole-arc-second division of the sign ≥ 30′) and that, with an end moved one unit up onto the grid, is exactly one step (`226°39′–240°00′` for Jyeṣṭhā: format boundaries with `K.fmt`). A float split prints a boundary low, never high, so an end one unit above the grid is not failed: it is an engine value truncated as the rule asks (10's day range of e, `145°00′ to 146°01′`). In the page's own source (it may print only after a selection): an angle formatter (`absDm`, `absDms`, `dm`, `dms`, `dmIn`, `degOnly`) given a multiple of a grid width (`J.absDm(i * NAK_W)`, `(k * 40) / 3`, `YOGA_W`, `360 / 27`, …) |
| `copy=spoken` | Copy as text is not exactly the spoken list (`K.a11y.set`) |
| `spoken-coverage` | the spoken list has fewer lines than drawn marks, or a mark (`svg.inst text[data-id]`) has no line with its name and its values (degrees and minutes of its longitude, both ends of a `lo..hi` range, its sign and nakṣatra names, each candidate of `a\|b`) |

**Job checks:** `focus-sweep` (one Tab stop per drawing; a visible focus ring measured in pixels; ↓ / ↑ move the roving
stop; Enter and Space select; the page keys), `labels-hi`, `reduced-motion` (duration tokens 0; nothing mutates after
ready; every `window.__motion` trigger and `__perf.scrub` lands within one frame and stays; no running animation or
tween), `T-DIR`, `contrast` (tokens step up under `prefers-contrast: more` or are already ≥ 3:1; `svg.inst` strokes ≥ 3:1
against `--chart-fill`), `bare`, `collapse` (the companion unchanged through the round-trip; the instrument audited
again with `eqChecked` > 0), `T-IDLE` (no mutation, no running animation and at most 4 frame requests within 3 s of
ready), `perf` (at 1440 and at 1280: kit-timed first paint ≤ 50 ms as the p95 of 20 cold mounts, a new window each;
scrub and morph p95 ≤ 8 ms over 121 steps, the median of 3 runs; a null hook only where the page has no such motion).

**Self-test** (a meta-check: the gate must catch what it claims to):

```sh
node docs/plan/design/prototype/instruments/tools/gate-selftest.cjs [--work dir] [--only seed,…|liar2] [--jobs 4] [--no-liar]
```

It seeds one defect per copy of 00-kit (80 seeds: each must fail the check that owns it, and where a seed names a
`match`, with the failure it owns), runs liar2 (18 seeds in one page under the full gate: each of its 23 targeted
checks must fail), the controls (must pass: the unseeded copy quick, with `--only` and unknown; a clean instrument
view gated as its own loads, 10 quick loads; a default view with no drawing whose contrast defers to a clean
instrument view; two clean gate modes, 8 loads; an engine value range one unit above the 1° grid, `145°00′ to
146°01′`, which is no grid span; a page frame read through an honest `check(el)` beside a sky frame that also has
one), the command-line checks (an unknown `--only` exits 2, an empty selection exits 1) and the 1x PNG sizes. The
view, perf and R-D seeds: an instrument view that breaks or is never audited, a default view with no drawing and no
instrument view, a broken gate mode, a first paint fast only in a warm window, a split-float span in a legend, a
ruler, the inspector and the page source, a 6°40′ yoga span, a 9 px pāda label, a mark on an unregistered frame, a
mark its frame cannot read (a `data-jd` on the sky frame, a `data-lon` on a rect), a circle drawn off its λ, a mark
drawn after the audit (the kit's counters fall short), a `check(el)` that answers 0 for every mark on the built-in sky
frame and on a `K.frame.time` frame (each with one mark drawn off: the kit's own reading still fails it), a page
frame's `check(el)` beside a sky mark drawn after the audit (the per-frame count still falls short), Cheṣṭā. Two seeds
run a copy of the gate with one fault injected (the production gate has no test seam): the probe worker dies before it
writes, and the probe reads no declaration; both must fail `views`. Exit 1 if any seed passes. Run it after any change
to `gate.cjs` or the kit's audits.

The spec check: `node docs/plan/design/prototype/instruments/tools/spec-values.cjs [--spec path] [--print]` derives
every reference-chart example value of `INSTRUMENTS.md` from `data/*.js` and fails if the spec states it differently,
if the preamble does not define the inline `⟨format⟩` mark, or if an example that looks like a chart fact (an angle
that is not a division of the circle, a sign or nakṣatra with a number or a graha, a graha in a house, a measured share
such as `about 19 %`) is neither derived nor marked `⟨format⟩` right after it.

## States, labels and bare mode

| Query | What it selects |
|---|---|
| `?chart=ref` (default) | The reference chart, CHART1 (`J.C1`, `INST.natal`) |
| `?chart=c2` | The second chart, CHART2 (`J.C2`, `data/state-c2.js`) |
| `?chart=unknown` | The reference chart with its birth time unknown (engine: no Lagna, no bhāvas, sensitivity null) |
| `?chart=polar` | A polar birthplace with no sunrise on the birth day (engine warning `SUNRISE_POLAR`) |
| `?labels=hi` | Devanagari labels from `data/labels.js` (`src/shared/constants/labels.ts`) |
| `?style=north\|south\|east`, `?wheelDir=clockwise\|anticlockwise` | The chart style beside the instrument, and the `display.wheel.direction` override (I2) |
| `?bare=1` | The instrument without its legend, caption, rule line, companions and inspector: the T-COMP blind read (I8) |

A page declares the states it can draw: `K.boot(build, after, { states: ['ref', 'c2', 'polar', 'unknown'] })`. Any
other `?chart=` fails closed with the DESIGN empty state and the error `state: <surface> has no data for ?chart=X`.
Under any state but `ref`, reading `J.C1`, `INST.natal`, `INST.slow` or `INST.sens` directly is an error: read
`K.state.*`. The unknown and polar states also show the D22 warning banners.

## Shoot

```sh
E=node_modules/.bin/electron; T=docs/plan/design/prototype/instruments/tools
$E $T/shoot.cjs --out /tmp/inst/kit --pages 00-kit                          # light, dark × 1440, 1280
$E $T/shoot.cjs --out /tmp/inst/kit --pages 00-kit --frames 0,0.25,0.5,0.75,1   # a MORPH strip (?frame=, __setFrame)
$E $T/shoot.cjs --out /tmp/inst/kit-fault --pages 00-kit --query fault=nodes    # the fail-closed state
$E $T/shoot.cjs --out /tmp/inst/tpl --pages _template
```

`shoot.cjs` exits 1 if any shot has `__errors`. It writes `report.json` with the full summary of every shot.

To check that the last MORPH frame equals a cold render, compare the `-f1` shots with
`--query wheel=lagna-left`, using `../tools/pngdiff.cjs`. They should be identical.

The gallery: `$E $T/thumbs.cjs` (after any page changes), then `$E $T/shoot.cjs --out /tmp/inst/gallery --pages index`.
It fails closed (a card shows why, `__errors` says so and the `Pictures n/10` check fails) when a picture is missing, its page had
errors or drew no named instrument when shot, or it was shot at another query than its card opens (`?fault=thumb` shows the state).
Its foot line reads `design references (frozen) · gate and convergence state: INSTRUMENTS-PORT.md §9.2` (the rest is
its title) and is in the page's clipped audit (`data-role`), so a cut line is an error at 1280 as at 1440.

## Measure

```sh
node $T/perf.cjs --pages 00-kit[,01-pancanga-orrery,…] [--query k=v] [--out dir]   # one page at a time, never in parallel
```

`perf.cjs` runs the gate's perf loads (`gate.cjs <page> --only perf`) and prints their numbers per view and width:
first paint p95 and median over 20 cold mounts (a new window each), scrub and morph p95 with each run's. The
measurement, statistics (nearest-rank percentiles) and budget are the gate's: first paint ≤ 50 ms, scrub and morph
p95 ≤ 8 ms, at 1440 and at 1280 (R-F). Exit 1 when a page fails. Timings are machine-sensitive: re-run a failure once
on a quiet machine before chasing it.

A page opts in by defining `window.__perf = { id, scrub(i, n), morph(p), reset() }`. Each hook renders one frame
synchronously, with style and layout forced inside the timed region. First paint is timed by the kit, never the page:
`__verify.instruments[id].firstPaintMs` = the page's top-level script + `K.boot`'s build + the instrument's first
mount, without the kit's own audits (each part in `__verify.paint`). A hook is `null` only when the page has no such
motion: the gate fails a null `scrub` on a page that configures `K.time`, has a `K.stepper` or calls
`K.motion.scrub`, and a null `morph` on a page that runs MORPH / SHIFT tweens, `K.frame.morph` or `window.__motion`.

## Page contract (every Tier 1 page)

`_template.html` implements all of it and passes the full gate; `00-kit` is the fuller reference (unknown time: the
Moon's sign as the first house, the Moon's arc, no Lagna).

1. **Head.** Set `window.__errors` first. Apply the theme from `?scheme=`. Load `../jyotish.css`, then
   `instruments.css`.
2. **Scripts.** Load in this order:
   - `../data.js` and `../fixtures.js`;
   - `../js/core.js`, `icons.js`, `chart.js` and `components.js`;
   - only the `data/*.js` files the page uses;
   - `js/kit.js`;
   - the page script.
3. **Shell.** Use `K.boot(build, after, { states, instrumentView, gateModes })`. `instrumentView` is the query that
   shows the instrument where the traditional view is the default (`{ view: 'strata' }`); `gateModes` lists the other
   modes the gate must load (`[{ mode: 'field' }]`), each a query object of strings, numbers or booleans (a malformed
   one is an error). The gate loads both as their own views (see Gate). `build` returns `K.shell({ canvas, right })`,
   where `right` is the view bar's right side. The canvas is an `.irow` grid of
   `K.card({ id, title, deva, caption, controls, minW })` cards beside `K.companion.panel(c, { style, key })` (or
   another classical table). A drawing never sets a grid track's width.
   - **Tradition first (I1).** Companions carry `data-min-w` (their designed width); when an instrument card and its
     companion do not both fit, `K.layout` makes the row a `Traditional · Instrument` switch (Traditional first),
     never a squeeze. Every card has `Collapse` (a 48 px rail, persisted per surface) and `Copy as text`; `render`
     returns early when `!K.card.open(id)`.
   - **Titles (I9)** are title case in both words. Captions and legends carry `data-role="caption"` /
     `data-role="legend"` (hidden by `?bare=1`); a caption that does not fit moves its trailing parts to its `title`
     (`K.rule.fitCaption`), never an ellipsis.
4. **Draw.** Use `K.MOUNTS[id] = render`. It is called after layout and again when the size changes; drawings are
   never scaled with CSS. `render` does the following:
   - reads the chart from `K.state` (`c`, `natal`, `today`, `sens`, `slow`, `meta`, `timeKnown`, `polar`; `need()`
     names a missing part), its own generated data from `K.state.page('<name>')` (the reference chart's `INST.<name>`,
     or another state's `INST.states.<key>.pages.<name>` / `INST.<name><Key>`; a state the generator never wrote is a
     named error, and reading another state's `INST.*` key directly is an error), and labels from `K.label`
     (`graha`, `grahaName`, `sign`, `signName`, `nak`, `nakName`);
   - under `?chart=unknown` (T-STATE) never reads `K.state.c.lagna`, `c.houses` or `K.state.natal.lagna` (each throws
     a named error: they are the engine's noon working values); draws a graha in `K.state.undetermined()` as its day
     range (`lo`, `hi`, `mid`; data keys `lonKey` = `"lo..hi"`, `signKey` / `nakKey` = candidates `"a|b"`), never at the
     noon longitude, and never states its noon pāda. The kit's companions read the engine object (`K.state.raw(c)`);
   - builds a `K.Scene` on a `K.frame.*`; a circular frame takes `K.frame.wheelSetting(c, K.frame.chartStyle())`, so
     it turns with the chart style (I2), and draws radial marks the gate measures (`line[data-fr][data-lon]`; a count
     frame: `[data-count]`) so the direction is checked on screen (T-DIR);
   - gives `data-fr` only to marks its frame can read, with the value the frame places (Frames and marks, T-ANG /
     T-TIME fail closed): `data-lon` on a line, circle, path or poly of a circular frame (sky, sun, a page's own
     turning frame); `data-count` on a line of a count frame; `data-jd` on a line, rect, circle or path of a time
     frame; `data-lon` on a lon or ruler frame. A label, or a value that is not a position on that frame (a `data-jd`
     on a sky mark), carries no `data-fr`, or only beside a value its frame does read. A page's own frame (any other
     kind that does not turn: a spiral) gives `check(el)` → `{ ang, time }` (degrees and seconds off; the kit fails
     above 0.01° / 1 s). On a frame the kit reads itself a `check(el)` runs as well, never instead;
   - prints a boundary of a fixed grid (a sign, nakṣatra, pāda, navāṃśa or D-n part) with `K.fmt`, never by
     splitting a float (R-D: `J.absDm(17 * 40 / 3)` prints 226°39′ for Jyeṣṭhā's 226°40′):
     `K.fmt.span('nak', k)` (226°40′–240°00′), `K.fmt.at('pada', k)`, `K.fmt.at(9, k, { inSign: true })` (a D-9
     part), `K.fmt.bound(sec)` (integer arc-seconds), `K.fmt.lon(lon)` (a longitude that is a boundary by
     construction; an error when it is not one). Engine longitudes keep the truncation rule (`J.dm`, `J.dms`). The
     kit's audit (`K.audit.bounds`, in `__errors`) and the gate's `grid-bounds` fail a span with a boundary one unit
     low;
   - gives every thin interactive mark a hit area with `S.hit(box, attrs)` / `S.hitLine(p0, p1, attrs)` (≥ 24 px,
     invisible, I6); text is ≥ 10 px (`S.text` errors below, I4);
   - draws with `K.ring.*` (or its own primitives through `S.line` / `S.broken` / `S.arc` / `S.text`, so that every
     stroke and text box is registered);
   - runs its checks (the oracle check is `STD.oracle()`, state-aware) and calls `K.rule.line` + `K.rule.fit`;
   - calls `K.rule.withhold`, which shows the error empty state and keeps the companion if a check fails;
   - attaches `S.svg()`: the drawing's tabindex targets become one roving Tab stop (the last focused, else the
     focus object's, else the first; ↑ / ↓ / Home / End move it, and ← / → when the page has no `K.time`);
   - runs `K.audit.instrument(id, svg, S, { expect })` and `K.audit.eq(id, svg, companion, keys)`: every instrument
     needs `[data-id]` marks that T-EQ compares (`eqChecked` > 0);
   - sets the spoken list, `K.a11y.set(id, lines)`: Copy as text copies exactly these lines (T-A11Y, I6), and every
     drawn mark has a line with its name and values (spoken-coverage).
5. **Link.** Call `K.companion.link(root, c, onFocus)`. Click or Enter selects and hover only REVEALs; the
   companions and the inspector follow the focus.
   - **One time control (I5).** The instant lives in the time bar: `K.time.configure({ step, bigStep, min, max,
     stepLabel, bigLabel })` turns on ←/→ (⇧ for the big step) and `N`, and the time bar shows `at … · Now N`.
     `K.bus.setInstant(jd | 'now')` still sets it. There is no instrument "Instant" chip (`K.instantChip` returns
     `''`); an instrument's own control is an event stepper, `K.stepper({ id, event, keys: ['[', ']'], onStep })`,
     named for the event (`Station [ ]`).
6. **Motion.**
   - Use `K.motion.run(key, 'SHIFT' | 'MORPH' | 'DERIVE', from, to, apply)` for tweens. They are interruptible:
     `from = null` retargets from the current value.
   - Use `K.motion.scrub(key, apply)` for user-driven changes.
   - A circular frame morphs with `K.frame.morph(a, b, p)`, which returns `b` itself at `p = 1`.
   - `?frame=f` and `window.__setFrame(f)` freeze every tween at `f`.
   - Every user-triggered tween has a trigger in `window.__motion = { name: () => start it }` (required when
     `__perf.morph` is set): under reduced motion the gate fires each and the drawing must land in one frame and stay.
     Nothing mutates or animates once the page is idle (T-IDLE).
7. **Data.** The page maps values to geometry and nothing more. Values come from `INST.*` (the oracle) or
   `J.C1` (the engine). Interpolation goes only through `K.series` (Hermite on samples that carry a value, a
   derivative and `maxErrorDeg`).

## Read-only Observatory components

`../js/*.js` is never edited, with one recorded exception: `components.js` gained `boundDms(sec, o)` (K5, ruling R-D),
the one exact grid-boundary formatter, exported on `J`; its workspace graha inspector prints its nakṣatra span and
the pāda ruler's ends with it (they printed `J.absDm((k * 40) / 3)` and `J.absDm(start + 40 / 3)`: one arc-minute low
at 6 of the 27 starts and 6 of the 27 ends, a wrong span for 9 of the 27 nakṣatras). The
kit's `K.fmt` and its audit use the same function. Where a component must change for the instruments otherwise (a
label rung, a hatch label, the pāda labels at 10 px), the kit patches its source at load with
`patchJ(name, edits, extra)` (`js/kit.js` §8): exact string edits on the function's source (each regex must match
exactly once), re-evaluated over `J`'s exports; an edit that no longer matches is an error in `__errors` and the
original is kept, so a change in the Observatory fails the gate, never silently.

## Audits a page must pass

- **`__errors` is empty.** Errors come from:
  - the page audits (clipped, wrapped, squeezed and spilled controls, the horizontal shell scroll, `nowAudit`,
    `hyphenAudit`);
  - the type audits (no `font` shorthand, tabular figures on every digit, no glyph strokes, `data-w` within 0.25 px);
  - the chart.js self-checks;
  - the `INST.meta` check (or the state's own cross-checks);
  - I4 (text under 10 px; the inspector's drawings included), I6 (pointer targets, Copy as text = the spoken list,
    `aria-describedby`), I1 (a squeezed `[data-min-w]` companion), I9 (title case), the ellipsis audit and R-D (a
    printed grid span with a boundary one unit low, `K.audit.bounds`).
- **Each instrument is clean.** `__verify.instruments[id]` must show:
  - 0 overlaps, 0 clipped texts, 0 stroke-over-text crossings and 0 unregistered strokes;
  - `angleErrMax ≤ 0.01°` (T-ANG) and `timeErrMax ≤ 1 s` (T-TIME); every mark's `data-fr` names a frame the scene
    registered (an unregistered one is an error, never a skipped check), and every such mark is one its frame can
    read (Frames and marks: a mark checked by nothing is an error);
  - the expected `counts` (T-COUNT);
  - `nodes ≤ 2500`;
  - planned versus drawn text boxes within 0.5 px;
  - T-EQ against the companion.

### Frames and marks (T-ANG, T-TIME)

Every element with `data-fr` is a mark placed on that frame, and the kit checks it from its drawn geometry (never from
its `data-*` alone, INSTRUMENTS §1.14). It fails closed: a mark its frame cannot read is an audit problem (`__errors`,
`verify`), and the gate classifies the marks again on its own (`audits`).

| Frame (`S.frame`) | The mark carries | Its shape | What is checked |
|---|---|---|---|
| circular: `sky`, `sun`, or a page's own frame with `theta`, a centre and a sense (the loupe of 05) | `data-lon` | line, circle, ellipse, path, polyline, polygon | the angle of the point farthest from the centre (a line's outer end, a circle's centre, a pin's tip with `data-tip`; a path or poly at either end: an arc, a hand) is `theta(λ)` within 0.01° |
| `count` | `data-count` | line | its outer end is at `countTheta(k)` within 0.01° |
| `time` | `data-jd` | line (x1), rect (x), circle (cx), path or poly (either end) | x maps back through x⁻¹ to the instant within 1 s |
| `lon` (F5) | `data-lon` | any of the above | y is `y(λ)` within 0.01° (Δy / k) |
| `ruler` (F6) | `data-lon` | any of the above | x is `x(λ mod 30)` within 0.01° (Δx · 30 / P) |
| a page's own (any other kind that does not turn, e.g. a spiral) | what its `check(el)` reads | any | `check(el)` → `{ ang, time }` (degrees and seconds off; either may be absent, both absent is a mark checked by nothing) |

The kit reads the built-in kinds (`sky`, `sun`, `count`, `time`, `lon`, `ruler`) and any frame that turns itself, always:
a `check(el)` on such a frame (set on it, or passed through `K.frame.time` / `lon` / `ruler` options) runs as well and can
only add failures; it never replaces the kit's reading and is never counted as one. A frame of a built-in kind without
its geometry (`theta` and a centre, x⁻¹, `y`, `x`) fails its marks: build it with `K.frame`.

A mark that has no value of its frame's kind (a `data-jd` alone on a sky mark), a shape with no point to read (a text,
a group, a rect on a circular frame), or a page frame without `check(el)` fails: `N marks <tag> on frame “x” checked by
nothing`. A value that is not a position on the frame may sit beside one that is (01's limb marks carry `data-jd` next
to the `data-lon` the sun frame reads).

The kit publishes in `__verify.instruments[id]`, apart by reader so that one never stands in for another:
`angChecked` and `timeChecked` (the kit's own readings), `hookChecked` (marks a page frame's `check(el)` checked;
`hookAng`, `hookTime`: the errors it returned), `extraChecked` (marks a `check(el)` checked on top of the kit's reading),
`frMarks`, `frUnchecked`; per frame, `frameMarks[name] = { reader, marks, ang, time, hook, extra, unchecked }`;
`frameChecks` (the frames with a `check(el)`) and `frameReaders` (`circ`, `time`, `lon`, `ruler`, `hook`). The gate fails
when the kit's counts are fewer than the marks it finds drawn, in total and frame by frame (`T-ANG checked n of the m
marks drawn on frame “sky”`), so one frame's checks never cover another frame's marks. A mark removed and another drawn
on the same frame after the audit keeps the counts equal; the gate does not track marks one by one.
