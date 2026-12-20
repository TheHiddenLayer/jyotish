# Instruments (authoritative)

Status: **authoritative spec** for the instrument layer. It turns `INSTRUMENTS-VISION.md` (written in isolation) and the
24 judged proposals (I01–I24, each revised by an adversarial verdict) into one grammar and a buildable list. Where this
file and the vision differ, this file wins. Where this file and `DESIGN.md` differ, `DESIGN.md` wins for everything it
already specifies (tokens, type, charts, lanes, time bar, inspector, audits); this file only **adds** to it, and every
addition is listed in §1.13. Instrument ids (I01…I24) are the workflow's proposal ids, not the vision's catalogue
numbers (vision I1…I15); where a vision item is meant, it is written "vision I8".

**Amendments of 2026-12-08** (SCOPE "Instrument rulings", final). The port ratification list (INSTRUMENTS-PORT §9) is
applied: R1, R2, R3, R4, R5, R13, R18, R20 and R21 as proposed; R6 with no exception to the motion limit (§1.6, T1-05);
R12 with no new easing (§1.6, T1-08); R11 as "the Daśā lanes panel opens on Periods, Bhāva is the second segment"
(T1-02); R7–R10, R14–R17 and R19 stand as recorded in the port plan, subject to the §1.14 gates. Rulings I1–I10 are
written into §1.1 (I1, I2), §1.2 (I2), §1.3 and §1.10 (I4, I6, I9), §1.6 and §1.8 (I5), §1.11 and §1.14 (I6, I7, I8)
and §6 (I10).

**Amendments of 2026-12-09** (the closing pass; the lead's rulings R-H to R-Q, recorded in INSTRUMENTS-PORT §9.2). The
prototypes are frozen design references; every spec-level question they raised is settled here, and every open
implementation defect is a named acceptance test in its port package. Written in: §1.1 item 8 and T-STATE (R-K, the
unknown birth time); §1.8 and T-STATE (R-Q, per-tab view state); §1.11 and §1.14 (R-F perf at both widths, T-ANG /
T-TIME in the kit; R-Q, the cold view switch); T1-01 (R-L near-boundary and polar words, the bare render, the clause-1
blind read; R-J almanac convention); T1-02 (the owner's edits as the page draws them, R-P; the SAV mean, R-I); T1-03,
T1-04, T1-05 (R-O sizes; R-I), T1-06 (R-K), T1-07, T1-08 (R-N States), T1-09, T1-10 (the label rule and States); §3
`Udaya layer` (R-L); §5 OV1 / OV2; §6 (R-H closure, R-Q VoiceOver pass). The second review round of the same day added
the unknown-time requests VA2, AV6 and JA4 (§5; T1-04, T1-05 with T1-03, T1-07), the line-3 precedence of T1-01,
T1-05's shipped 8 px gap (F = 482 / 382; since C12, 488 / 388) and derived loupe M, T1-08's Latitude day range, the
shared SVG arrow in paths (§1.1 item 8, SCOPE W3) and a cold view switch figure per view (§1.11), which round 3
replaced.

**Spec round 3 of 2026-12-09** (rulings R-R to R-U, SCOPE; INSTRUMENTS-PORT §9.2 says where each is written): one
cold-view-switch budget with named, prefetched exceptions (§1.11, §1.14; R-R); T1-01's reserved near-words line 4, its
polar qualifier `not classified (no sunrise)` and a line-3 precedence that is lossless first (R-S, R-T); T1-10's
Motion / day and its day sources under an unknown time (R-U, §5); T1-01's unknown-time janma, T1-05's loupe and Lagna
mark, T1-06's day path and ChartView slots; its two fix-ups are listed in INSTRUMENTS-PORT §9.2.

**Example values (I3).** No value in this file is typed by hand. A value stated for the reference chart (CHART1) or
its reference instant (2026-12-07 10:48 IST) is generated from the prototype data (`instruments/data/*.js`: Swiss
Ephemeris through the oracle, "generated, do not edit"), formatted as the app formats it (truncated angles,
`truncFixed` scores), and checked against this file by `instruments/tools/spec-values.cjs`, which fails if any value
here differs. Every other example value is marked **⟨format⟩** right after it (after its code span when it has one:
`P1 +4:12` ⟨format⟩) and asserts nothing about the chart; there is no blanket exemption, and the script fails on an
unmarked angle, sign or nakṣatra fact, or measured share. The yoga figure family and the lit and ringed rules are engine output
(IR-YO, §5), never a generator's or a page's.

**Port-C rulings of 2026-12-12** (C1 to C26, SCOPE, final). Written in: §1.1 item 8 (C15 Motion / day under an
unknown time, the mean nodes excepted; C17 bhāva numbers from a varying Lagna); §1.3 (C12 one card face); §1.10 (C21
a label with no place listed in words, as C18's badges are; C23 citations in Latin digits); §1.14 (C15); T1-01 (C20 `no kṣaya or vṛddhi`;
C21 in the Year); T1-02 (C5 the qualified rail; C23); T1-03 (C19 `contactsLeft`); T1-04 (C7 the host surfaces' day
range); T1-05 (C9 per-cell AV6; C11 its three deviations); T1-06 (C14 the pinned bracket row); T1-08 (C15); T1-09
(C13 legend isolation); T1-10 (C2 and C3 a refused cycle; C15; C22 the ranked tiers); §5 (C2 SU1's refused cycle, C3
GO4's `sense`, C5 DA1's `qualifier`, C9 AV6). INSTRUMENTS-PORT carries C4 (§5.3), C10 (§2 principle 1, §6.2) and
the packages' tests; the other rulings (C1, C6, C8, C16, C24 to C26) bind the engine, a package as built, the
kit, the e2e harness or the review process, and change no text here.

Reading order: §1 grammar (applies to every instrument, Tier 1 and later) → §2 Tier 1 (build now) → §3 Tier 2 (later,
brief) → §4 killed (with reasons, so nobody re-proposes them) → §5 engine requests → §6 build order.

Reference geometry used throughout (DESIGN §2.3, measured): window 1440×900; workspace canvas 703 px tall with 10 px
padding, so its content box is **1100 × 683 at 1440** and **940 × 683 at 1280** with the 320 px inspector docked. An
instrument card (§1.3) has 1 px border and 16 px side padding, so a full-width card body is **1066 px at 1440** and
**906 px at 1280**. Every figure below is a reference value: every instrument is a measured mount (DESIGN §2.3
"Measured drawings") that reads its box and draws at that width, never CSS-scaled.

---

## 1. Grammar

### 1.1 Tradition first (the non-negotiables, made testable)

1. **The traditional presentation is the page; the instrument is a lens on it.** On every surface the traditional
   companion (chart, table, tree, day scroll, limb list) is on screen at the same time as the instrument, or the
   instrument is a non-default segment of a switch whose default segment is the traditional view (Vargas
   `Grid · Matrix · Strata`). No instrument is ever the only way to read a fact.
2. **Never contradict.** Every fact an instrument draws is also in its companion, from the same engine field. The
   e2e step for each instrument asserts value equality between the instrument's `data-*` attributes and the
   companion's cells (§1.14 test T-EQ).
3. **Same selection.** Selecting a fact in the instrument selects it in the companion and the inspector, and the
   reverse (§1.8).
4. **Tradition supplies the frame where it has one.** Sign order, the zodiac turning as the chart style draws it
   (item 7), the kakṣyā order, the
   kāraka order, house counting from a reference, inclusive counting, the varga weights: instruments draw these
   exactly as the texts and the engine state them, never "improved".
5. **Name the rule and its source** on the instrument itself (§1.9), and name the variant in force.
6. **Tradition first in layout (I1).** On every surface the traditional view is the default view and keeps its
   designed width at 1280 and 1440: the day scroll ≥ 404 px, AvGrid sign columns ≥ 28 px, the gocara table and the
   chart cards unsqueezed. Where an instrument and its companion do not both fit, the instrument becomes a segment or
   a card the user opens, never a squeeze. Every instrument card can be collapsed (to a 48 px rail that keeps its
   title and stays one Tab stop); the choice persists per surface. Test T-TRAD (§1.14).
7. **The instrument turns with the chart (I2).** Wheel direction follows the chart style by default (§1.2); an
   instrument never turns against the chart the user reads beside it. Test T-DIR (§1.14).
8. **Unknown birth time: never a noon value as if known (ruling R-K).** With the birth time unknown, the engine's
   working instant is local noon, and no instrument prints, draws or speaks a noon value of a quantity that moves over
   the birth day as if it were known. Each such quantity is shown as its day range or path where the engine gives one
   (`unknownTime.arcs`), as the Grahas table's cells show it (`cellVaries` and `arcShown` in
   `src/renderer/src/components/planetFacts.ts`: a path such as `Cn 16°28′ → Cn 28°23′` ⟨format⟩, or a range with its
   stations). In visible text the step between a path's ends (and between the holders of a rank, T1-07) is the shared
   SVG arrow, never a text U+2192 (SCOPE W3; the Inspector's `ArcRange`); U+2192 stands only in a `title` (`arcText`),
   and the spoken list and Copy as text read `to` (the arrow's visually hidden word). Where the engine gives no range,
   the quantity reads `undetermined` in the shared Varies mark (SCOPE W16), and a value deliberately stated at noon
   (08's `combust at local noon`) carries the same mark. This covers every graha's longitude and motion (under unknown
   time `cellVaries` always varies the longitude column), not only the grahas whose sign, nakṣatra or pāda the day
   leaves open (`K.state.undetermined()` in the prototypes): a graha whose sign holds all day still moves through it.
   A graha's Motion / day reads `undetermined` (R-U) wherever the day changes it; the mean nodes' motion holds all
   day and prints as known. That exception lives in `planetFacts.cellVaries` alone (ruling C15), so the Grahas table,
   the Inspector and the Gati table read the same, and no table keeps an override of its own.
   Chart furniture too (ruling C17): a drawn bhāva number counted from a varying Lagna carries the varies mark (W8),
   in every chart style and in the spoken labels, as the Aṣṭakavarga heads do.
   A drawn mark follows the same rule: a graha that moves 1′ or more over the day is drawn as its day range (two edge
   lines and the band between, or an arc), never at one longitude. Test T-STATE (§1.14).

### 1.2 Frames (the only coordinate systems an instrument may use)

Every instrument names its frame in its caption, and every ring or lane uses exactly one frame (the Orrery combines a
F1 sky and a F2 bezel, ring by ring). There are six. No seventh frame may be introduced without amending this
section.

| Frame | Mapping | Where | Caption text |
|---|---|---|---|
| **F1 Sky** | θ = `wheelTheta(λ, display.wheel.orientation, display.wheel.direction, λ_As)` (model/wheel.ts, SVG degrees, clockwise-positive on screen); point = (cx + r·cos θ, cy + r·sin θ) | Orrery rings, Kakṣyā field, nakṣatra wheel | `Sky · Meṣa top` or `Sky · Lagna east` |
| **F2 Sun-locked** | e = signedDiff(λ, λ☉) ∈ [−180°, 180°); θ = −90° − e (anticlockwise) or −90° + e (clockwise) | Sūryāntara dial, the Orrery's tithi/karaṇa bezel | `Sun at top` |
| **F3 Count-from** | house or sign k counted inclusively from a reference R (k = 1 is R); sector centre θ_k = −90° − 30°·(k − 1) (anticlockwise; +30° clockwise) | Bhāveśa web; Tier 2 vedha ring | `from Lagna` / `from Candra` |
| **F4 Time** | x = x₀ + W·(t − t₀)/(t₁ − t₀), t in JD UT, linear in elapsed days; labels in the chart's display zone | Bhāva river, Sandhi ladder, Gocara strands (x) | `Times IST UTC+05:30` (DESIGN fact-chip grammar) |
| **F5 Time × longitude** | x per F4; y = y_ref − k·wrap(λ − λ_ref) with longitude **increasing upward** | Gocara strands | `Longitude ↑ · centred on natal Candra` |
| **F6 In-sign ruler** | x = x₀ + P·d/30°, d ∈ [0°, 30°) | Kāraka ladder, varga ruler (Tier 2) | `0–30° in sign` |

Rules:
- `wheelTheta` is the single implementation of F1; F2 and F3 are written once in `model/wheel.ts` next to it
  (`sunTheta(e, direction)`, `countTheta(k, direction)`), and every circular instrument imports them. The existing
  `display.wheel.orientation` (`aries-top` default, `lagna-left`) and `display.wheel.direction` settings drive every
  F1 instrument, and the direction drives F2 and F3 (their zero is always at the top: the Sun, or the reference); no
  instrument has its own orientation switch. **The direction follows the chart style (I2):** unless
  `display.wheel.direction` is set, South Indian is clockwise and North and East Indian are anticlockwise, so an
  instrument turns the way the chart beside it reads; an explicit `display.wheel.direction` overrides the style. The one frame
  switch allowed is Sky ⇄ Sun (F1 ⇄ F2) on the Pañcāṅga Orrery, a MORPH by −λ☉ (§1.6).
- **Circles only for true cycles**: the zodiac (F1), the synodic cycle (F2), the 12-fold count (F3). Life time is
  never drawn on a circle (§4: daśā wheel, life spiral killed).
- **Ayanāṃśa basis.** F1/F2/F5 longitudes are in the chart's ayanāṃśa, except pañcāṅga quantities, which are in
  `DayPanchanga.calendarAyanamsa`. An instrument whose basis differs from the chart's says so in its caption
  (`calendar basis: Lahiri`), exactly like the limb list.
- **Exaggeration is printed.** Any non-unit scale (F5's px/°, the Sandhi ladder's px/min, the Bhāva river's zoom)
  is printed on the axis (`1 px = 0.71°`, `±15 min`).

### 1.3 Ring, lane and card kit

**Instrument card.** The chart-card chrome (DESIGN §5 Chart card): `--bg-surface`, 1 px `--line`, 16 px side
padding, 12 px top and bottom padding. From top:

| Row | Height | Content |
|---|---|---|
| Title row | 28 | IAST title 600 13 px `--text-1`, Devanagari 400 12 px `lang="sa-Deva"` where the concept is traditional; right side: the instrument's segmented controls (24 high, DESIGN §5 Segmented control), its event steppers (I5, §1.8), then `Copy as text` and `Collapse` (24 × 24; I6, I1) |
| Body | card − 76 | the drawing (a measured mount) |
| gap | 6 | |
| Rule line | 18 | left: rule + source + variant tags (§1.9); right: checks (§1.9); 400 10 px `--text-3`, baseline 13 |

A full-height card in the 683 px canvas therefore has a **607 px body**.

**One card face (ruling C12).** This chrome (title 600 13 px, gloss 12 px, padding 12 / 16 px) is one face for every
instrument card; the host panels beside it keep their own (the Jaimini and Aṣṭakavarga panel titles are 500 15 px),
and a view's one-title-face check admits exactly these two faces. Where an instrument card shares a column with host
panels whose texts stand on a rail (the Jaimini panels' 14 px), the card's side inset takes the host's rail, so the
column keeps one left edge; its top and bottom padding stay the kit's.

**Zodiac bezel (every F1 circle wears the same one).** Ratios of the bezel's outer radius R_b, taken from the shipped
nakṣatra wheel (`WHEEL_R`: sign 165–190, nakṣatra 135–165, pāda ticks 135–141 in a 400 box):

| Band | Inner | Outer | Content |
|---|---|---|---|
| Sign band | 0.868 R_b | 1.000 R_b | 12 sectors; abbreviation 500 10 px at mid-radius, Lagna's sign 600 `--lagna` |
| Nakṣatra band | 0.711 R_b | 0.868 R_b | 27 sectors of 13°20′; `nakRingLabel` short name 10 px at mid-radius |
| Pāda ticks | 0.711 R_b | 0.742 R_b | 108 ticks, 1 px `--chart-line`, at every 3°20′ that is not a nakṣatra boundary |

Bezel strokes: outer and inner circles 1 px `--chart-frame`; sign spokes 1 px `--chart-frame`; nakṣatra spokes 1 px
`--chart-line`. Band fills alternate `--chart-fill` and `--seg-b` (never `--seg-a` under `--chart-line`: measured
2.87:1 light, below 3:1). Text size is in CSS px and does **not** scale with R_b; geometry does.

**Lanes (every F4/F5 instrument).** The Daśā-lane grammar of DESIGN §4.7 applies unchanged: now pin (2 px stem, 7×3
head overhanging 3 px), knock-out chips, labels at x = a + 3, Key 600 10.5 over `yyyy-mm` 400 10 (I4 raises DESIGN's 9.5 inside instruments), two-rung ladder,
never an ellipsis, `nowAudit`, `auditMarks`. One amendment (§1.13 A1): a **third rung** — a segment too narrow for its
key is drawn as fill only and named in its `<title>`; a lane whose median segment is under 2 px is replaced by a 1 px
midline and the text `below resolution · zoom in` (never a stipple, which would read as the dotted "conditional"
texture of §1.5).

**Audits.** Every instrument registers `__verify.instruments[id] = {texts, strokes, overlaps, clipped, crossings,
angleErrMax, timeErrMax, counts}` and runs the chart audits: no text overlaps another (≥ 1 px apart), no text
leaves its region, no stroke crosses a text box (Liang–Barsky, as `labelStrokes`), every rendered advance equals the
packer's assumed width within 0.25 px, tabular numerals on every digit node, no `font` shorthand. `overlaps`,
`clipped` and `crossings` must be 0; the page fails otherwise. Since I4 and I6 the audits also fail on any text under
10 px (SVG and HTML); any ellipsis or text clipped by its box; any pointer target under 24 × 24 px that does not meet
the WCAG 2.5.8 spacing exception (a thin mark gets an invisible hit area, never a fatter mark); a Tab stop without a
visible focus ring; and an instrument whose spoken list differs from its Copy as text (T-A11Y). They run under
`prefers-contrast: more` too (Increase Contrast: faint ink steps up to `--text-2` / `--link-solid`).

### 1.4 Graha identity: the traditional palette is rejected

**Decision.** Grahas are identified by their **abbreviation** (Su Mo Ma Me Ju Ve Sa Ra Ke, 600 weight; the Lagna `As`
in `--lagna`), in Devanagari under `display.labels.script = 'hi'`, exactly as in the charts. **No graha has a hue.**
Colour stays semantic (§1.5).

**Why (measured: WCAG 2.x contrast, CIE76 ΔE, Machado 2009 CVD simulation at severity 1; candidate values dark /
light: Su `#D9774A`/`#B5552A`, Mo `#E8ECF2`/`#FFFFFF`, Ma `#E0524A`/`#C2302A`, Me `#4FB863`/`#2E8A3E`, Ju
`#E8BE45`/`#C9971A`, Ve `#F4F1EA`/`#FBF8F0`, Sa `#2E3F78`/`#1F2B55`, Ra `#7A7F8C`/`#5F6470`, Ke `#9A8A70`/`#7D6E55`).**
The traditional varṇas (Sun copper, Moon white, Mars red, Mercury green, Jupiter gold, Venus white/variegated, Saturn
black/dark blue, nodes smoke) were tuned per theme as far as they stay recognisable and then measured against the
tokens they would sit beside:

| Failure | Dark | Light | Threshold |
|---|---|---|---|
| Moon white vs Venus white (both traditional "white") | ΔE 7.3 | ΔE 4.8 | ≥ 30 to be told apart |
| Moon white on `--chart-fill` | 16.2:1 (but ΔE 1.2 from `--text-1`: reads as plain ink) | **1.00:1** | ≥ 3:1 |
| Venus white on `--chart-fill` | — | **1.06:1** | ≥ 3:1 |
| Saturn dark blue on `--chart-fill` | **1.92:1** | 13.7:1 | ≥ 3:1 |
| Jupiter gold on `--chart-fill` | 10.8:1 | **2.65:1** | ≥ 3:1 |
| Jupiter gold vs `--caution` (birth-time uncertainty) | **ΔE 13.5** | ΔE 32.2 | ≥ 30 |
| Sun copper vs `--lagna` (Lagna's reserved saffron) | **ΔE 19.0** | **ΔE 9.7** | ≥ 30 |
| Sun vs Mars, deuteranopia | **ΔE 6.3** | **ΔE 2.5** | ≥ 15 |
| Mars red vs Mercury green, deuteranopia | **ΔE 11.6** | ΔE 14.8 | ≥ 15 |

Every fix (grey Moon, light Saturn, dark Jupiter, a non-copper Sun) stops being the traditional colour, which was the
only reason to use it; and a palette would break DESIGN I3 (one accent, Lagna's saffron reserved) and I4 (colour never
the only signal). Identity therefore stays typographic, which is also what every traditional chart does.

### 1.5 Semantic colour and texture

Colour means **state**, never identity, and one token has one meaning everywhere.

| Token | Meaning on instruments | Never |
|---|---|---|
| `--text-1`, `--chart-frame` | the fact (a body, a mark, a boundary that is data) | furniture |
| `--chart-line`, `--line-faint` | furniture (spokes, ring edges, grid) | data |
| `--accent` (+ `-wash`, `-wash-2`, `-line`) | selection, keyboard focus, the view instant and now | a category, a quality |
| `--lagna` | the Lagna only (its line, its label, its sign) | a state |
| `--caution` (+ `--caution-wash`) | birth-time uncertainty: ±U bands, sensitivity, "may change within ±U", undetermined facts | combustion, doṣa, "bad" |
| `--hatch` | avoid / veto / doṣa windows (Rāhu kāla, Viṣṭi, Vyatīpāta, Vaidhṛti) and outside-life (pre-birth); in charts also full dṛṣṭi (DESIGN, unchanged) | two meanings in one instrument |
| `--night-band` | night | under `--chart-line` (2.29:1 light): strokes over it use `--chart-frame` |
| `--positive`, `--negative` | never on an instrument (never red against green) | — |

**Dignity is never a hue.** It is the chart's arrow glyphs (↑ exalted, ↓ debilitated, DESIGN I4), the IAST word in
the companion, and, where a scale is the point, a **position** (the Varga strata's vishwa height).

**Time states.** Past = faded to `--text-3` plus the word `past` (or the pre-birth hatch); now and the view
instant = the accent now pin; future = ink. No other encoding of past/future.

**Textures** (one meaning each, across all instruments):

| Texture | Meaning |
|---|---|
| Solid fill / solid stroke | the fact holds: present, rules, occupies, direct motion |
| Outline only | a favourable or named window (Abhijit, favour Choghaḍiyā), or "aspects" in a two-tier link |
| 45° `--hatch` | avoid / veto / doṣa / outside life |
| Dotted (1 on 2, round caps) | conditional: holds only under a named variant or within ±U |
| Dash 4/3 on a body's path | vakra (retrograde) stretch |
| Dash 2/2 hairline | construction: pins, index pointers, staff lines to a natal point |
| Double hairline (two 0.75 px lines, 2 px apart) | a shadow graha (Rāhu, Ketu) |
| Bar-ended line | obstruction (vedha) — reserved for Tier 2 |
| Filled / open arrowhead | applying / separating (Tājika) — reserved for Tier 2 |

### 1.6 Motion

Motion is a **verb with a meaning**, never decoration. There is no ambient, idle or autoplay motion anywhere.

| Verb | Meaning | Duration | Easing | What interpolates | Reduced motion |
|---|---|---|---|---|---|
| **SCRUB** | the user drags or steps the instant | none: the frame follows the input | none | every mark is re-sampled from engine series at the new instant (never tweened) | unchanged (user-driven) |
| **SHIFT** | same geometry, new reference (re-centre, pan to a reference, new X) | `--dur-shift` 320 ms | `--ease-standard` | translation / rotation of one `<g>` only | 0 ms |
| **MORPH** | the frame changes form (scheme change, stamp rotation, frame switch) | `--dur-morph` 480 ms | `--ease-standard` | positions along exact geometric paths (angles along arcs, never chords) | 0 ms |
| **DERIVE** | a rule shown step by step ("Show how") | `--dur-explain` 480 ms per step, user-advanced | `--ease-standard` | one step's marks | steps stay discrete, each instant |
| **REVEAL** | hover / focus emphasis, a layer on or off | `--dur-fast` 120 ms (in), `--dur-quick` 80 ms (out) | `--ease-enter` / `--ease-exit` | opacity only | 0 ms |

Rules:
- **Discontinuous quantities snap.** A sign index, a nakṣatra, a count, a rank never tweens through invalid
  intermediate values; a label that changes value cross-fades in `--dur-fast`.
- Every MORPH and SHIFT is interruptible (a new input retargets from the current frame) and ends exactly on the
  engine's geometry (test: the final frame equals a cold render).
- Scrubbing plays at most 1 day per second, and only while a key or the play button is held/toggled by the user.
- `display.a11y.reducedMotion` and `prefers-reduced-motion` set all four duration tokens to 0 ms (the existing
  `tokens.css` rule is extended to the three new tokens). Play under reduced motion steps whole days, once per second
  (R18).
- **No step exceeds its token (R6).** A sequence of verbs is several DERIVE steps of ≤ 480 ms each, each advanced by
  the user; there is no composite step and no exception to the motion limit. **No new easing (R12):** every motion
  uses the durations and easings of this table.
- **Following now (I5).** An instrument that follows "now" updates at most once a minute and without motion (a
  re-sample, never a tween); tests run under a frozen clock.

### 1.7 Reading depths

| Depth | How it is reached | What it shows |
|---|---|---|
| **Glance** | the instrument as it opens | the answer to its one question in 3 seconds (each Tier 1 spec states the question and the 3-second read) |
| **Focus** | hover, arrows, click | REVEAL of one object; the companion row highlights; the inspector shows the focus object |
| **Derive** | "Show how" (`D` steps, `⇧D` back, `esc` ends) | the rule, stepped with DERIVE; every number from engine output with its provenance |
| **Proof** | always present | the traditional companion, the rule line with source, the checks, "Copy as text" (the same text as the screen-reader list) |

### 1.8 Selection and linking

- **One focus object per chart tab** (DESIGN §6: graha, bhāva or period). Instruments read and write it. An
  instrument may highlight anything that `related()` / `relatedHouse()` (engine-backed, DESIGN §7) links to it.
- **One time control (I5): the time bar's instant** (`instant: JdUt | 'now'` per chart tab), shared by every
  instrument and table of that tab that shows a moment (Transit, Pañcāṅga, Strength's dial, Aṣṭakavarga transit
  markers). The time bar carries it: when it is not now, the bar shows `at 2027-03-16 07:35 · Now N` beside the
  MD/AD/PD chain, and `N` returns to now. An instrument header never carries a second "Instant" chip or control; it
  carries only its own **event steppers**, named for the event (`Station [ ]`, `Boundary [ ]`), which move that same
  instant. It never crosses chart tabs. It is not the deferred app-wide time cursor (SCOPE; plan-final §10); when the
  shared cursor ships, this state becomes it with no instrument change.
- **One tolerance per chart**: U = `ChartResult.sensitivity.uncertaintySec` (from `timeAccuracyMin` or the setting).
  The Sandhi ladder (T1-06) is its only editor and the only place a **trial time** exists; every other instrument
  reads U and draws its `--caution` envelope from it, and always shows the recorded time.
- Hover is never selection: hover REVEALs only inside the instrument and its companion; click/Enter selects.
- **Per-tab view state (ruling R-Q).** The segment, X, reference, zoom, window and mode an instrument offers are held
  per chart tab: switching to another view or tab and back restores them; they never cross tabs, and a new tab opens
  at the defaults. Test T-STATE (§1.14).

### 1.9 Rule line, provenance and checks

Every instrument carries one rule line (§1.3): `Rule · <what> · <source>` followed by tags (DESIGN §5 tag, 17 high)
for the variants in force, e.g. `Kakṣyā 8 × 3°45′ · order Sa Ju Ma Su Ve Me Mo As · transits §6.1` `[BAV bphs]`.
Sources come from engine provenance fields where they exist (`YogaResultItem.source`,
`KarakamshaInfo.ruleId`, `VargaPosition.method`, `DashaTree.applicabilityRule`), else from the spec section that
defines the rule. Disputed or project-convention rules carry `[convention]` or `[modern]`; an UNVERIFIED engine
component carries the shared Unverified Badge (W6; its drawn word stays `Unverified`) with the component name in
`title`, standing beside the words of the component it qualifies, never directly after another author's tag (ruling
C102: the River's stands in the caption band beside `double transit`, not on the rule line).

**Checks** (right side of the rule line) are invariants the instrument asserts against engine output before drawing,
e.g. `Σ SAV 337 ✓ · 7 BAV totals ✓`. They **fail closed**: if one fails, the drawing is replaced by the DESIGN error
empty-state (`Instrument withheld: SAV sums to 335, expected 337 under bavVariant bphs. The table below is the
engine's output.`) and the companion stays. Standard checks:

| Check | Value |
|---|---|
| SAV | Σ = `ashtakavarga.expectedTotals.sav` (337, or 335 under `bphsLiteralText`) |
| BAV | row totals = `expectedTotals.bav` (48/49/39/54/56/52/39) |
| Kakṣyā | 96 slots per ring; marks per ring = BAV total |
| Nakṣatra | 27 sectors, 108 pādas |
| Karaṇa | 60 cells, 8 Viṣṭi |
| Viṃśottarī | Σ MD years = 120 |
| Viṃśopaka | Σ weights of the scheme = 20 |
| Nodes | Ketu = Rāhu + 180° (≤ 1e-9°) |
| Lagna | drawn angle within 0.01° of `lagna.lon` |

### 1.10 Labels and type

DESIGN §2.2 applies in full: tabular numerals, no `font` shorthand, truncated angles (`5°38′27″` ⟨format⟩), U+2212
minus, ISO dates, countdowns `in 99 d`, IAST with the anusvāra `ṃ`, Sanskrit tagged `sa-Latn` / `sa-Deva`, line
box ≥ 1.35 × font size. Instrument text is never under **10 px**, no exceptions (I4: the former 9 and 9.5 px station
letters, chips, tags, badges and axis numerals are raised; the audit fails on any smaller text). Labels never move off
their true position to make room for a mark that is not text (DESIGN §4.7 rule 11); they move along their ring or lane
by the packer (`spreadRingLabels`, `ringMinSep`) with an elbow leader, and leaders end 2 px short of the label box.
A label that no place clears is never dropped silently (ruling C21): the drawing leaves it out and counts it, and it
is listed in words in the card's note and is in the instrument's title, its spoken list and Copy as text, as T1-09's
clause badges (ruling C18) and T1-03's natal contacts (ruling C19) are; T1-01's Year names its month labels and
margin callouts so on readout line 5 (IN-orrery §13.3). An instrument whose own rule is stronger keeps it: T1-10
names every graha in every frame and fails the frame closed where a label has no place (T1-10 Label placement).
Labels follow `display.labels.script` (IAST or Devanagari) everywhere an instrument names a graha, sign or nakṣatra,
and every audit holds in both scripts.
Figures follow `display.numerals` (`toNumerals`) everywhere an instrument sets one, its titles, spoken words, Copy as
text and the kit's rule line (`N checks`, `N more`) included, with one exception (ruling C23): a citation stays in
Latin digits under every numerals setting (`BPHS 34.2–7`, `PD 15.1`), since it names an edition's verse and is copied
and searched as printed. One shared helper sets the setting's digits outside a citation and the citation as printed
(the River's `citedNumerals`, requested for `src/shared/format.ts`, IN-river); every instrument and view goes
through it.

**Names (I9).** Instrument titles are title case in both words (`Gocara Strands`, `Sandhi Ladder`, `Kāraka Ladder`);
IAST per SCOPE ruling 14 (`Viṃśottarī`, `saṃkrānti`).

### 1.11 Performance budgets

| Budget | Value | Measured by |
|---|---|---|
| First paint after the engine reply | ≤ 50 ms at 1440 and at 1280 (p95 of 20 cold mounts) | `performance.mark` in the e2e step |
| Scrub frame (script + layout) | ≤ 8 ms p95, 60 fps | e2e drives 120 key steps, reads `__verify.instruments[id].frameMs` |
| Engine series for the default window | ≤ 150 ms (≤ 500 ms for 120-year sign spans) | engine bench (`bench:host`) |
| DOM size | ≤ 2,500 SVG nodes per instrument | e2e count |
| Cold view switch (rulings R-Q, R-R; provisional until IQ measures the packaged app) | the instrument painted at its final size with every series that does not wait on a named slow request: p95 ≤ 150 ms at 1440 and 1280 on the reference chart, from the key press on the view's number key; a series that waits on a named slow request shows its pending state within the same 150 ms (below) | e2e `viewSwitch(id)`, p95 of 20 switches at each width, each with the prefetcher off and the request cache empty (INSTRUMENTS-PORT §4.12, §6) |

Each budget is judged at 1440 and at 1280 (I7, R-F): first paint as the p95 of 20 cold mounts (a new mount each,
never a reload); scrub as the p95 frame time over 120 key steps and MORPH as the p95 frame time over every frame of
the transition, each the median of 3 runs; the cold view switch as the p95 of 20 switches, each with the prefetcher
off and the request cache empty (R-R). The prototypes' gate measures exactly this (README "Gate": 121 scrub steps and
121 MORPH frames per run).

**Cold view switch (ruling R-R).** One budget for every instrument. With the chart open and the host view not yet
shown in the session, from the key press on the view's number key, the instrument is painted at its final size with
every series that does not wait on a named slow request, p95 ≤ 150 ms at 1440 and 1280 on the reference chart
(provisional until IQ measures the packaged app). A series waits on a slow request when the INSTRUMENTS-PORT §5.4
budgets of the requests it waits on, summed, are over 66 ms (150 − 34 − 50): every request there is slow by itself but
BT6's trial chart, the shipped `computeChart` at a committed instant and the shipped `expandDasha` (15 ms a call
each). A series paints only when every request it reads has resolved; until then it is a `PendingSeries`. A partial
paint (a chip at a wrong time, a dot without the label T-COUNT counts, a strand without its vakra dashes) is a wrong
paint, never a pending state. A series that waits on a slow request holds a fixed-size pending state in place: its
area is laid out at its final size, so nothing shifts when it lands; nothing is drawn inside it, no spinner; the
instrument's readout (its caption where it has none) and its spoken list say that the series is computing
(`strands: computing` ⟨format⟩). Each such series is a named exception in its package's Performance line
(INSTRUMENTS-PORT §6) with its request(s) and its figure: the §5.4 budgets of its requests and of those the view issues
before them (one engine host process runs one job at a time), plus the 50 ms paint. Such requests are prefetched in
idle time when a chart opens. Each host view's module registers, at load, a function from the chart, the settings and
the tab's bus state (`kit/bus.ts`) to its slow requests; IK's prefetcher calls every registered function when a chart
opens and again when that tab state changes, and issues the requests one at a time at the lowest priority on engine
host B, the background host (`src/main/engineHost.ts`), so a prefetch never delays a cold request on host A
(INSTRUMENTS-PORT §4.1, §5.1); a view opened later, one never shown included, usually paints whole within the 150 ms.
`viewSwitch` runs with the prefetcher off and the request cache empty (with them on, nothing is pending to measure),
and once more with another view's prefetch running on host B, at the same p95 ≤ 150 ms; a figure is timed from the
view's first request (INSTRUMENTS-PORT §4.12, §6). A `Withheld`, an empty frame or a pending state never stands in
for a series that is not a named exception. *Derivation (a note, not the budget):* the shell's measured switch is
34 ms (the slowest key-to-tab time of the app's nine digit switches in the Wave 2 e2e log); with the 50 ms first
paint a view that waits on no request needs 84 ms, and one default-window request at its 150 ms budget would make
234 ms (34 + 150 + 50), so such a request is an exception with a pending state, never part of the budget.

Above the node budget the dense layer (strand samples, 96×7 marks) draws on a `<canvas>` under an SVG overlay that
holds every text, hit target and focus ring, so the audits still see all text. Engine series are fetched for the
visible window plus one window on each side and cached per (chart, settings hash, body, window).

### 1.12 D24: what the renderer may and may not do

May: map engine numbers to space (F1–F6); format; sort and group engine records; take the min/max/sum of engine
numbers for display (a stability bracket is the intersection of engine intervals); interpolate engine samples with
cubic Hermite **only** where the engine supplies value and derivative per sample and declares the maximum
error (≤ 0.01°).

May not: compute a lord, a house count, an aspect, a dignity, a kāraka, a yoga clause, a tithi/karaṇa name, a station,
a crossing, a combustion state, or extrapolate a longitude from a speed. Every such fact is an engine field or an
engine request (§5). Pure modules in `src/shared/astro/` (`kakshya.ts`, `gochara.ts`, and the ones §5 adds) are
allowed only because the engine calls the same function and the oracle checks it.

### 1.13 Additions to DESIGN.md (the only ones)

| Id | Addition | Values |
|---|---|---|
| A1 | §4.7 lanes: third rung and below-resolution midline | §1.3 |
| A2 | Motion tokens | `--dur-shift: 320ms; --dur-morph: 480ms; --dur-explain: 480ms;` all 0 ms under reduced motion |
| A3 | `--link-solid` (Bhāva river "rules / occupies") | `light-dark(#434D61, #A9B3C7)`: 7.50 / 8.00:1 light on `--seg-a` / `--seg-b`, 8.48 / 8.88:1 dark |
| A4 | `--link-tint` (Bhāva river "aspects") | `light-dark(#B9C2D2, #3A4560)`; its fill is only 1.58–1.96:1 against the lane, so the tier is carried by a 1 px `--link-solid` top rule (≥ 7.5:1) and the fill only reinforces it |
| A5 | `--strata-fill` (Varga strata) | `light-dark(#DDE3EC, #1A2234)`; `--text-1` on it 13.89 / 13.17:1, `--text-3` 4.61 / 4.94:1; its step edge is 1.5 px `--chart-frame` (7.47 / 5.61:1), not `--chart-line` (2.52 / 2.67:1, fails) |
| A6 | Focus-object linking contract | §1.8 view instant and tolerance |
| A7 | `__verify.instruments` | §1.3 |
| A8 | View-bar segments and one display setting | Vargas `Grid · Matrix · Strata` (Strata `⇧S`, R2); Daśā lanes panel `Periods · Bhāva` (opens on Periods, R11); Strength `Ṣaḍbala · Aṣṭakavarga · Gati`; Yogas `Yoga detail` (`Conditions · Yoga Figures`, before the `Yogas view` segment; opens on Conditions); Overview slot picker gains `Bhāveśa` (`display.ui.overviewSlot2: VargaKey \| 'moon' \| 'bhavesha'`) |

### 1.14 Done means (every Tier 1 instrument)

| Test | Assertion |
|---|---|
| T-ANG | every drawn angle within **0.01°** of `frame(engine longitude)` (parsed from the SVG geometry, not from `data-*`) |
| T-TIME | every drawn time position maps back (x⁻¹) to the engine instant within **1 s** |
| T-COUNT | counts of marks, cells, segments equal the engine's (listed per instrument) |
| T-EQ | instrument `data-*` values equal the companion's cells |
| T-AUDIT | `__verify.instruments[id]` overlaps = clipped = crossings = 0, no text under 10 px, no ellipsis, light and dark, at the six DESIGN widths, 1x and 2x (I4, I7) |
| T-FAIL | a seeded engine fault trips the named check and the instrument fails closed |
| T-MOTION | frame strips at 0 / 25 / 50 / 75 / 100 % of each MORPH/SHIFT; the last equals a cold render |
| T-A11Y | one Tab stop, the keys listed, the accessible name and the spoken list; Copy as text = the spoken list; pointer targets ≥ 24 px or spaced per WCAG 2.5.8; a visible focus ring at every Tab stop (keyboard focus sweep); the audits hold under Increase Contrast (I6) |
| T-PERF | §1.11 budgets at 1440 and at 1280: first paint the p95 of 20 cold mounts (a new mount each); scrub the p95 frame time over 120 key steps and MORPH the p95 frame time over every frame of the transition, each the median of 3 runs; the cold view switch the p95 of 20 switches from the key press, each with the prefetcher off and the request cache empty, and once more with another view's prefetch running on engine host B at the same p95 ≤ 150 ms, each named exception's pending state inside the 150 ms, no layout shift when its series lands, and the series within its figure, timed from the view's first request (§1.11; I7, R-F, R-R) |
| T-STATE | the audits, T-EQ and T-A11Y hold for a second chart, Devanagari labels, reduced motion, an unknown birth time (no Lagna, no bhāva; facts that depend on the time drawn as undetermined, never guessed) and a polar place (no sunrise: the engine's warning, no invented day), each at the six widths (I7); a state the instrument cannot draw fails closed with the DESIGN empty-state, never a wrong drawing. Under an unknown birth time, every graha's printed, drawn and spoken longitude and motion (the instrument, its companion, its inspector rows, its spoken list and Copy as text) is checked against the engine's day arc: one value fails where its two ends print differently in the shown format, whichever it is (D°MM′, D°MM′SS″, degrees and minutes in words), whether or not the graha's sign, nakṣatra or pāda is undetermined (§1.1 item 8, R-K); the mean nodes' Motion / day, which holds all day, prints as known (C15). Each per-tab view state (§1.8) survives a view switch and a tab switch and never crosses tabs (R-Q) |
| T-DIR | under the South Indian style the wheel turns clockwise, under North and East Indian anticlockwise, and `display.wheel.direction` overrides both (I2); measured from the drawn angles of two signs |
| T-TRAD | the traditional companion is present, visible and at its designed width at 1280 and 1440, its default segment unchanged (I1); collapsing an instrument card persists per surface and leaves the companion unchanged |
| T-IDLE | with the clock frozen nothing moves on its own: no DOM mutation for 3 s after load, the 3 s starting once the last named exception's series has landed (§1.11; I5) |
| T-COMP | a blind read: a fresh reviewer sees only the instrument (no legend, no caption, no rule line) and states its insight; pass = the instrument's 3-second read. An instrument that fails is reworked or moves to Tier 2 (I8) |

The owner's own read and a practitioner sign-off are external acceptance items: recorded as pending, never claimed
(I8). In the prototypes, `instruments/tools/gate.cjs <slug>` runs T-AUDIT, T-A11Y, T-STATE, T-DIR, T-TRAD (the I1
widths), T-IDLE and T-PERF mechanically (README "Gate"); T-ANG and T-TIME run in the kit over every mark that names a
frame, measured from the drawn geometry by the frame's own mapping (fail closed: a mark its frame cannot read fails).
A page's own frame of no built-in kind (01's Year spiral) is read through its `check(el)`, which never stands in for
the kit's reading of a built-in frame (F1–F6); the gate holds the kit's counts to the marks drawn, frame by frame.
T-COUNT and T-EQ are the page's own checks, registered in `__verify` and failed by the gate when absent. The
prototype kit's T-STATE check looks only for the D°MM′SS″ noon form of the grahas it lists as undetermined, and its
`grahaTable` and companion chart print and speak noon longitudes for the others; that is a limit of the frozen
prototypes (INSTRUMENTS-PORT §9.2), and the port's T-STATE is the one written above.

---

## 2. Tier 1: build now

Ten instruments, at least one per surface. Each is specified so that it can be built and tested without guesswork.
Where an engine field does not exist yet, the instrument names the exact request (§5) and the part that waits for it;
nothing waiting is drawn as a placeholder or a disabled control (SCOPE "omitted, never a placeholder").

| # | Instrument | Proposal | Surface | Frame | Companion (stays on screen) |
|---|---|---|---|---|---|
| T1-01 | Pañcāṅga Orrery | I02 | Pañcāṅga (8) | F1 + F2 | limb list, day scroll, calendar lines |
| T1-02 | Bhāva River | I01 | Daśā (3) | F4 | Daśā treegrid, period inspector |
| T1-03 | Gocara Strands | I05 | Transit (4) | F5 | transit wheel (natal + transit rings), gocara table |
| T1-04 | Varga Strata | I10 | Vargas (2) | own (weights × vishwa) | Grid and Matrix, Viṃśopaka card |
| T1-05 | Kakṣyā Field | I06 | Strength · Aṣṭakavarga (5) | F1 | BAV/SAV grid, prastāra table |
| T1-06 | Sandhi Ladder | I04 | Intake → Overview | F4 (elapsed) | three chart slots at the trial time, intake Resolved panel |
| T1-07 | Kāraka Ladder | I13 | Jaimini (7) | F6 | Cara kāraka table (same rows) |
| T1-08 | Bhāveśa Web | I15 | Overview (1) | F3 | D1 chart in slot 1, bhāva inspector |
| T1-09 | Yoga Figures | I24 | Yogas (6) | the chart's own geometry | yoga list, clause table |
| T1-10 | Sūryāntara Dial | I07 | Strength · Gati (5) | F2 | motion table (From Sun, Motion, C, R, Ceṣṭā), planet table state chips |

---

### T1-01 Pañcāṅga Orrery

**Question.** Where are we in the lunation, which of the five limbs runs now and how much of it is left, and which
tithis, nakṣatras and yogas of this cycle still to come are kṣaya (no sunrise) or vṛddhi (two sunrises)? The last
part is answered in the readout's words, not by the dial (ruling R-C; the ended ones are named in the spoken list
and the inspector).
**3-second read:** the Moon hand on the Sun-locked bezel names the tithi and shows its elapsed share. (Round 3, ruling
R-C: the sunrise ticks with their kṣaya / vṛddhi flags and the avoid hatch are Tier 2, §3; see Comprehension.)

**Placement and size.** Pañcāṅga view, left card **520 × 683** at both 1440 and 1280 (body 486 × 607). The existing
limb list, day scroll and calendar lines move to the right column: **570 px** at 1440, **410 px** at 1280 (the day
scroll is designed at 404, DESIGN §5 Today). The Home Today panel is unchanged (its 404 px are fully budgeted). Body:
dial **480 × 480**, centred; under it the readout, **5 lines at an 18 px pitch** (line 4 is reserved for the near
words, so the block's height is fixed: R-S), then the legend's two rows. The column is
480 + 11 + 4 × 18 + 15 + 16 + 7 = 601 px of the body's 607: from the dial's box, the first line's middle 11 px under
it, the lines 18 apart, the legend's first row 15 px under the last line and its second 16 px below that, and 7 px of
the last row's em box under its middle (the gaps are the prototype's tight form, 01 `geometry()`; the pitch stays 18).
A shorter body (a state banner, a reduced height) scales the dial's radii, never its text, then drops legend rows, the
last first; it never drops or moves a readout line, and a body shorter still scrolls the drawing.

**Geometry** (dial centre c = (240, 240); zodiac bezel R_b = 232, §1.3):

| Ring | r (px) | Frame | Cells | Drawn |
|---|---|---|---|---|
| Sign band | 202–232 | F1 | 12 | abbreviation 500 10 px at r 217; the Sun's sign 600 |
| Nakṣatra band | 166–202 | F1 | 27 × 13°20′ | short name 10 px at r 184; pāda ticks r 166–173 at every 3°20′; gaṇḍānta points: 3 px `--text-1` dots at r 202 on 0°, 120°, 240°; the janma nakṣatra (chart basis index) outlined 1 px `--text-2` |
| Yoga ring | 146–162 | F1 on the Sun–Moon midpoint | 54 × 6°40′ | cell j covers m ∈ [j·6°40′, (j+1)·6°40′) with m = Y/2, Y = (λ☉ + λ☾) mod 360°, and is yoga (j mod 27) + 1; no hatch (the inspector marks Vyatīpāta and Vaidhṛti `avoided`; ruling R-C); two index pointers (dash 2/2, `--text-2`, r 146–162) at m and m + 180° |
| Gap | 142–146 | | | |
| Tithi bezel | 114–142 | F2 (locked to the Sun) | 30 × 12° | cell i covers E = λ☾ − λ☉ ∈ [12i, 12i + 12); numerals 500 10 px at r 128: 1…14, `P` (Pūrṇimā), 1…14, `A` (Amāvāsyā), full name in `<title>`; Śukla (bright) cells the lighter fill in both themes, Kṛṣṇa (dark) the darker: light Śukla `--chart-fill`, Kṛṣṇa `--seg-b`; dark Śukla `--seg-a`, Kṛṣṇa `--chart-fill` |
| Karaṇa bezel | 98–112 | F2 | 60 × 6° | no text; no hatch (the current karaṇa is named in the readout, `(Bhadrā)` when Viṣṭi; ruling R-C); the fixed karaṇas (cells 0, 57, 58, 59) carry a 1 px inner rule |
| Hub | 0–94 | | | `MoonDisc` (geocentric phase, r 28) at the centre |

Hands (F1, from r 34 to r 202): **Sun** 1 px `--chart-frame` with the ☉ glyph (circle r 5, 1 px `--text-1`, dot
r 1.25) at r 64; **Moon** 2 px `--text-1` with a 14 px phase glyph (`moonDisc` library size) at r 88. The two glyph
radii differ by 24 px, so they never overlap, even at conjunction. The bezel's zero boundary lies on the Sun hand.

**Kṣaya and vṛddhi, in words (ruling R-C, round 3).** The dial draws no sunrise tick, no kṣaya / vṛddhi flag and no
hatch: the blind reads (§3, `Udaya layer`) took them only from the words beside the dial. The engine's classification
(PA2: each cycle's sunrises at the place and per element `kshaya` / `vriddhi` by the udaya rule, panchanga §9.3) is
stated in the readout's third line for the elements still to come or now, in the limb list's chips, the spoken list
and the inspector (each element's sunrises, past ones included). Check `udaya ⇔ kṣaya/vṛddhi` on the engine's own
data: every sunrise of a cycle lies in exactly one cell of its ring (E, λ☾ or m at the sunrise), that cell is the
engine's udaya element of the sunrise, and per element 0 sunrises ⇔ kṣaya, 2 ⇔ vṛddhi, ended elements included (fails
closed; `?fault=udaya` flips one flag). T-EQ: the readout's kṣaya / vṛddhi words (each token carries the element it
names, in every form, names or counts) = the engine's flags of the elements still to come or now, each once.

**Now / instant.** The current cell of each ring has a 1 px `--accent` outline (the Daśā-lane `.cur-o` rule). The
current tithi cell's elapsed share is a 16 % `--accent` fill from the cell's start to the Moon hand, with a 2 px
`--accent` arc on the bezel's outer edge over the same span; the Moon hand marks the share's end, so no radial is drawn
(the prototype's round-3 encoding, IN-orrery §2; it replaces an `--accent-wash` fill and a 1 px `--accent-line`
radial). The legend's `elapsed` key draws both.

**Readout** (5 lines of facts under the dial, 500 12 px; label words `--text-3`; line 4 is reserved for the near
words, R-S): `2026-12-07 10:48 IST · instant · today’s sunrise 06:22` (`now` while following now; shorter form
`sunrise 06:22`; where the day's sunrise falls on a civil date before the instant's, between the clock's midnight and
sunrise, it carries its date, `sunrise 2026-12-21 06:29`, never `today’s`; a record without a sunrise of its own reads
its `SUNRISE_POLAR` data as the companion's Sunrise row does: on panchanga §15.14's second-branch record, the date's
own sunrise, `sunrise 11:44 starts this date’s Vedic day` ⟨format⟩, shorter `Vedic day from 11:44`; else the engine's
claim, `No sunrise at this place for this date` ⟨format⟩, shorter `no sunrise for this date`, never `on this date`,
with a sunrise that falls during the date for another Vedic day (§15.0.5) named after it where it fits, `23:04 starts
the next date’s Vedic day` ⟨format⟩, and in its title; `this date` is line 1's civil date, and the record's date is
written where it differs, `the Vedic day of 2020-07-08`; the spoken list says the same in full; line 1 reads the record
only while it is the day holding the instant, its window ended at the date's own sunrise on a second-branch record) /
`Elongation 339°55′ · Sun Vṛścika 20°52′ · Moon Vṛścika 0°47′` / kṣaya and vṛddhi in words, the only place the Orrery
states them (ruling R-C), for the elements still to come, or now: `no sunrise (kṣaya): yoga Śiva, Indra · two sunrises
(vṛddhi): Śravaṇa`, full names in cycle order (tithi, nakṣatra, yoga), the yogas always after the word `yoga` (Śukla,
Vṛddhi, Siddhi, Śiva, Indra and Brahma are yoga names that would read as a pakṣa, a flag or a deity) / the near words
/ the yoga and the karaṇa. Shorter forms of the kṣaya / vṛddhi words keep both words and take the ring labels (`Kṛ 2`,
`PBhā`), then the short words (`kṣaya:`, `vṛddhi:`) with full names, then both short, then counts, each with its
limb's noun (`1 tithi, 2 yogas`): never a bare number beside a bezel numbered 1–14, never an ellipsis. Each limb's
flags are those of its own cycle in view (the lunation, the nakṣatra cycle, the yoga cycle), so the three end at
different instants and a flag past one cycle's end is not yet named: the title of line 3's key words and the spoken
list name each cycle's end (`nakṣatra cycle to 2026-12-19 15:58 IST` ⟨format⟩). **Line 3** is
at most two parts, joined by ` · ` in this order: (i) the qualifier of the cycles without udaya classification (polar,
States), `<limbs>: not classified (a day of the cycle has no sunrise)`, e.g.
`tithi, nakṣatra: not classified (a day of the cycle has no sunrise)` ⟨format⟩, short form
`tithi, nakṣatra: not classified (no sunrise)` ⟨format⟩; no form of it is the bare phrase `no udaya`, which a jyotiṣī
reads as kṣaya, the opposite claim (ruling R-T); (ii) the kṣaya / vṛddhi words of the classified cycles, or, where
those flag nothing still to come, `<limbs>: no kṣaya or vṛddhi still to come` naming only the classified cycles, e.g.
`yoga: no kṣaya or vṛddhi still to come` ⟨format⟩, short form `yoga: no kṣaya or vṛddhi` ⟨format⟩ (ruling C20:
the comma form `no kṣaya, vṛddhi` can be read as `vṛddhi present`, so no form of it is used; the limbs are written
only when (i) is present; with every cycle classified the part reads `no kṣaya or vṛddhi still to come`). The line is
486 px at 1440 and at 1280 (the card is 520 at both), and it is fitted by one precedence that takes every lossless
step before the lossy one: (1) part (ii) steps through its named shorter forms (the ring labels, then the short words,
then both), each element still named, and its none-variant takes the short form `<limbs>: no kṣaya or vṛddhi`
(`no kṣaya or vṛddhi` with every cycle classified); (2) part (i) takes its short form, the same fact in fewer words,
which it always keeps; (3) part (ii) takes its counts, the only step that drops names (each count's `title`, the
spoken list and the inspector keep them); (4) if (i) and (ii) at their shortest still overflow, the Orrery fails
closed (§1.9; the limb list is the read). **Line 4, the near words (ruling R-S),** is a reserved line: the readout's
fixed height includes it, so whether it is set never moves another line or the legend; when no sunrise is near an end it
is empty, and the spoken list and Copy as text say nothing for it. A sunrise still to come (or today's) within
`panchanga.nearBoundarySeconds` of an element's end is named there by its full date and its limb (ruling R-L):
`sunrise near an end: 2026-12-13 (nakṣatra)` ⟨format⟩, shorter `near an end: 2026-12-13 (nakṣatra)` ⟨format⟩, two or
more joined by `, `, soonest first. Its precedence at 486 px: (a) `near an end:`, which drops only the word `sunrise`;
(b) the soonest near sunrise by its full date and limb, then `and 1 more` ⟨format⟩, the others named in that phrase's
`title` (the spoken list and the inspector name each one, and T-EQ counts the title's). The soonest near sunrise's
full date and limb are always visible text, at 1440 and at 1280, in Sky and Sun: never only in a `title`, never a
count (`1 sunrise near an end`), never the month and day alone (`12-13` reads as a range or as two tithi numbers);
only the remainder, `and N more`, may sit in a title. The widest form (b) can take, three limbs and `and N more`, fits
486 px (an S15 unit test, in Latin and under `labels=hi`); a line that did not fit would fail closed, never hide the
date. **Line 5:** `yoga Sukarmā · karaṇa Viṣṭi (Bhadrā)` (the limbs the rings carry no words for; shorter forms drop
`(Bhadrā)`, then the limb words). The yoga pointer and the karaṇa cell stand beside their words as key glyphs. Under
`?bare=1` (the T-COMP blind read: no legend, no caption, SCOPE I8) neither the readout nor the legend is set, so the
blind read sees no answer text and no symbol key: line 2's elongation would give the tithi by ⌊E/12°⌋, line 3 names
the kṣaya / vṛddhi elements and line 5 the karaṇa. The calendar basis and the sunrise definition are rule-line tags.
End times stay in the limb list (the companion); the dial does not repeat them.

**Legend** (Day, two rows of 10 px keys, 16 px apart, 12 or 8 where a row would not fit; hidden under `?bare=1`):
janma · Lagna · gaṇḍānta · instant / elapsed · Śukla · Kṛṣṇa · fixed karaṇa. A state keys only the marks it draws
(unknown birth time: no Lagna; the janma as States draws it, dashed with the Varies mark only where the janma nakṣatra
varies; chart basis ≠ calendar basis: `janma: chart basis`, `Lagna: chart basis`).

**Comprehension (I8, ruling R-C).** Round 1 put the facts in words first and took the keys out of the bare view; its
blind read passed clause 1 only (clause 2 took zooming at 1x and the faded past flags were unexplained; clause 3 was
worked out from cell positions, the hatch nearly invisible in the dark scheme). Round 2 reworks the geometry: the
flags 7 px and 5 px with a 1.5 px rule, drawn for the elements still to come only; the hatch 3× its coverage and, on
the yoga ring, kept to the outer part away from the tick zone; the hatch's names in the readout (`avoided: …`) and the
yogas named as yogas. A fresh blind read follows round 2. If it still misses clause 2 or 3, kṣaya / vṛddhi and the
hatches move to Tier 2 (§3) by an amendment here, and the Orrery keeps the tithi at a glance and states kṣaya / vṛddhi
in its readout text only. Renders for each read: `?bare=1`, Day scope, reference chart, 1440, light and dark, 2x, Sky
and `?view=sun`. **Round 2 result and amendment (round 3):** the round-2 blind read again read clause 1 only; the
reader took clause 2 and 3 from readout lines 3 and 4 (the prototype's four-line readout: line 3 the kṣaya / vṛddhi
and near words, line 4 the yoga and karaṇa; `the caption is what settled it`), counted the yoga ring's two copies as
four kṣaya cells and placed them on the nakṣatra band, and told the Viṣṭi hatch from the yoga hatch only after
zooming. By this rule the sunrise ticks, the kṣaya / vṛddhi flags, the open tick and the avoid hatch move to Tier 2
(§3, `Udaya layer`); the 3-second read is clause 1 (the tithi and its elapsed share), and kṣaya / vṛddhi stand in the
readout's words. The next blind read grades clause 1 from these renders. **Result (closing pass, ruling R-H): clause 1
passes.** A fresh reader, shown only the four `?bare=1` renders, found the Moon hand on the Sun-locked bezel, named
the current cell Kṛṣṇa 14 and read its elapsed share as about a third from the wash between the cell's start and the
hand, in about 3 s a render after the first; that matches the reference instant (E = 339°55′, tithi cell 28).
Evidence: `$EV/inst-close-result.json`, `closed[0].blind` (the 01 entry); the reads in
`$EV/inst3/01-pancanga-orrery/blind-r3/` and the grade in `$EV/grade-r3b/` (`$EV` as INSTRUMENTS-PORT §6 defines it).
The grader noted that those renders still set readout lines 2–4 (the prototype's four-line readout), against I8, and
that the reader used line 2 only to confirm the reading; T-COMP for T1-01 is clause 1, and the bare render with no
readout or legend text is S15's acceptance test S15-A3 (INSTRUMENTS-PORT §6.7; evidence there).

**Year scope** (segmented `Day · Year` in the title row; omitted until engine request PA3 ships). The tithi/karaṇa
bezels and the yoga ring are hidden; the sign band stays. The Sun's longitude over the amānta year (Caitra new moon to
the next) is drawn on an Archimedean spiral, angle F1(λ☉), radius r = 60 + 130·(t − t_start)/(t_end − t_start), so 13
lunations never overlap. New moons are 3 px dots on the spiral; each lunation's arc is labelled with its māsa at its
mid-angle (packed); saṃkrānti spokes (sign boundaries) run 1 px `--chart-frame` from r 60 to r 202. A lunation arc that
crosses no spoke is **adhika**: drawn as a double stroke and labelled `Adhika Jyeṣṭha`; one that crosses two is the
kṣaya month (`kshayaFollows`) and carries both names, the kept and the omitted one (`Pauṣa · kṣaya (Māgha omitted)`
⟨format⟩); the next arc is not kṣaya (SSŚ 6 *dvisaṃkrāntimāsaḥ kṣayākhyaḥ*; IR-PA3 §2.2 "Terms", §9 R9). Margins come
from the engine (`new moon 4.48 h before Mithuna saṃkrānti`) as callouts. Acceptance: 2026 at Delhi, Lahiri, shows
Adhika Jyeṣṭha with that margin (10.7′); under Raman, Yukteshwar and True Puṣya it shows Adhika Āṣāḍha.
A month label or margin callout that no place clears is left out and counted (`yearLabelsLeft`, `calloutsLeft`),
never silently (ruling C21; IN-orrery §13.3): readout line 5, which the Year leaves empty otherwise, names it in words,
its forms fitted widest first (`Not drawn: the label of Pauṣa kṣaya (Māgha omitted)` ⟨format⟩; a callout's reads
`the margin of …`), its title the spoken words; the spoken list, Copy as text and the dial's name name it too, and the
month table names every month.

**Motion.** SCRUB: the instant moves; every hand and outline is re-sampled from the engine series (Hermite on
engine samples, error ≤ 0.01°), elements change exactly at engine instants; outlines and labels that change snap,
their text cross-fades `--dur-fast`. Play: Space toggles 1 day per second, never autoplay. Frame change (title-row
segmented `Sky · Sun`, or a change of the orientation setting): MORPH `--dur-morph`, every mark rotates along its
arc (Sun frame: the whole dial by −λ☉, so the Sun hand stands at the top).

**Interaction and keys** (one Tab stop; `role="group"`). `←`/`→` ±1 h; `⇧←`/`⇧→` ±1 day; `[`/`]` previous / next new
moon; Space play/pause; `↑`/`↓` move the focused ring (sign · nakṣatra · yoga · tithi · karaṇa), whose current cell is
announced and whose limb-list row highlights; `N` now; drag the Moon hand to scrub (the angle is inverted through the
engine series, nearest solution to the current instant).

**Accessibility.** `aria-roledescription="pañcāṅga dial"`; label `Pañcāṅga at 2026-12-07 10:48 IST: Kṛṣṇa Caturdaśī, 32.7
percent elapsed; nakṣatra Viśākhā pāda 4; yoga Sukarmā; karaṇa Viṣṭi (Bhadrā); Sun in Vṛścika` (the reference instant,
generated: E = 339°55′ lies in tithi cell 28 and Viṣṭi cell 56; Y = 81°39′ in yoga 7; the share is angular, the Moon
hand's place in its 12° cell); the drawing points at the spoken list with `aria-details`, never `aria-describedby`
(the list stays in the accessibility tree, a line at a time; IK.md §11). Spoken degrees via `spokenDeg`.

**Companion and linking.** Limb list, day scroll, calendar lines. Hover a cell → the matching limb-list row and
day-scroll segment REVEAL; select → the limb row is selected; the day scroll shows the civil day containing the
instant and draws the instant as its 1 px now-line (DESIGN §4.7 rule 11) in accent.

**Rule line.** `Tithi ⌊E/12°⌋ · Karaṇa ⌊E/6°⌋ · Yoga ⌊(λ☉ + λ☾)/13°20′⌋ · udaya rule panchanga §9.3` + tags
`[calendar: <calendarAyanamsa>]` `[sunrise: <sunriseDefinition>]` `[karaṇa order: <panchanga.karana.fixedOrder>]`.
Checks: `27 · 108 · 60 / 8 Viṣṭi · udaya ⇔ kṣaya/vṛddhi ✓` (8 Viṣṭi from the engine's karaṇa names, PA4; the udaya
check on the engine's sunrises, above).

**Data.** Exists: `DayPanchanga` (`tithi[]`, `nakshatra[]` with `padaEnds`, `yoga[]`, `karana[]` with `name`,
`udayaTithi`, `udayaNakshatra`, `udayaYoga`, `tithiVriddhi`, `nakshatraVriddhi`, `DayElementSpan.kshaya`,
`calendarAyanamsa`, `sunriseDefinition`, `sun`, `masa`, `flags.nearBoundary`, `flags.polarUndefined`); under an
unknown time `unknownTime.moonNakshatras` (the janma outlines). Requests: **PA1** `sunMoonSeries` (its `phaseK` at the
view instant is the hub MoonDisc's phase; the chart's `bodies.Mo.phase`, the birth instant's, is not read), **PA2**
`panchangaCycle`, **PA3** `calendarYear`, **PA4** `karanaNameOf`, **PA5** `yogaVriddhi` (§5).

**States.** Polar (no sunrise): no kṣaya or vṛddhi (a cycle holding a day without sunrise has no udaya classification;
the readout and the spoken list say so); line 1 states the record's own sunrise words (Readout: `No sunrise at this
place for this date`, or on a second-branch record `sunrise 11:44 starts this date’s Vedic day`); the rings still
draw. Whenever any cycle of the instant lacks udaya classification, even on a date that has a sunrise, line 3 names
those limbs with the qualifier in every form (part (i) of the Readout:
`tithi, nakṣatra: not classified (a day of the cycle has no sunrise)` ⟨format⟩, shortest
`tithi, nakṣatra: not classified (no sunrise)` ⟨format⟩, never the bare `no udaya`: ruling R-T), and part (ii) names
only the cycles that are classified (`yoga: no kṣaya or vṛddhi still to come` ⟨format⟩ where they flag nothing; ruling
R-L). The spoken list, Copy as text and the inspector state part (i) in its long form only,
`<limbs>: not classified (a day of the cycle has no sunrise)` (e.g.
`tithi, nakṣatra: not classified (a day of the cycle has no sunrise)` ⟨format⟩), never a short form and never `no udaya`
(ruling R-T). T-STATE holds this case at 1280 and at 1440: a polar place at an instant where some cycles lack the
classification and a sunrise near an end is flagged; line 3 is fitted by the Readout's precedence with (i) and (ii) on
it, and line 4 shows the soonest near sunrise's full date and limb, nothing clipped. `nearBoundary` (`?fixture=near`, a
gate mode in Sky and Sun; the generator picks a home place where a sunrise still to come of the now cycles is flagged):
the readout's line 4 names the soonest such sunrise by its full date and its limb as visible text in every form (only
the remainder, `and N more`, in a title; never a count), the spoken list names every flagged sunrise of the cycles, and
T-EQ holds the named sunrises to the engine's flags (ruling R-S). Unknown birth time: no Lagna; the janma
outline is drawn on each `unknownTime.moonNakshatras` entry, dashed with the Varies mark when there is more than one
and plain when there is exactly one (the janma nakṣatra is then known; SCOPE W8, W14); nothing marks the natal Moon at
the noon working instant (no noon Moon hand or tick; the hands are the view instant's); the legend keys the janma as
drawn. Chart basis ≠ calendar basis: the janma outline keeps the chart's nakṣatra index and the caption says
`janma: chart basis`; the Lagna tick stands at the chart's Lagna (its own basis: the renderer converts no longitude,
D24), so its legend and its title say `Lagna: chart basis`, the tick standing off the calendar-basis zodiac by the
difference of the two ayanāṃśas.

**Tests.** T-ANG: Sun and Moon hands and yoga pointers within 0.01° of the engine value mapped by F1/F2. T-COUNT:
12/27/108/54/30/60 cells; 8 Viṣṭi in the engine's karaṇa names. T-EQ: current cell index of each ring = the limb
list's element; the readout's kṣaya/vṛddhi words and its near-boundary sunrises = engine (line 4's and its `title`'s,
each once); no form of part (i) is the bare phrase `no udaya` (R-T); the readout's height and every line's place are
the same with line 4 set and empty, and the soonest near sunrise's date and limb are visible text (R-S). T-STATE
(unknown time): the janma outlines are the `unknownTime.moonNakshatras` entries, dashed with the Varies mark exactly
where there are two or more; nothing marks the natal Moon at noon (§1.14). 2025–2027 at Delhi and London, 0 kṣaya /
vṛddhi mismatches, each comparison naming its sunrise convention (ruling R-J): against a published almanac (Drik
Panchang, upper-limb refracted sunrise) only under `sunrise.definition = upperLimbRefracted`, with its nakṣatra and
yoga cells at ayanāṃśa Lahiri (Drik's), recorded with the vector; against the oracle twin under the default
`hinduGeometric`; plus the named Chennai new-moon vector of INSTRUMENTS-PORT §5.3, where the two conventions disagree
on Amāvāsyā's vṛddhi. Year scope 2026 acceptance above. Stated values: the Hermite Sun and Moon are held inside the
engine's cells (an instant at an engine boundary states the new element), and every printed degree and share is parsed
back and held inside the cell the page names (readout, spoken list, inspector; the Moon to its sign, its nakṣatra and
the pāda the engine's `padaEnds` name), at every engine element start, pāda end, Moon sign change and saṃkrānti of the
window at 0, ±1e-9, ±2e-8 and ±1e-7 d. Exact grid boundaries (nakṣatra, pāda, yoga spans in the inspector) print from
whole arc-seconds (`K.fmt`, ruling R-D). Year scope: every spiral mark is held by the spiral frame's own check (its
angle against F1(λ☉) at the time its radius stands for, and that time against its `data-jd`). The gate loads the Year
scope (drawn in the Sky frame only, its Sky · Sun control disabled, ruling C38), the Choghaḍiyā slot and `?fixture=near`
(Sky and Sun) as gate modes.

---

### T1-02 Bhāva River

**Question.** In which Mahā-, Antar- and Pratyantardaśā does the running lord **rule or occupy** bhāva X, when are
Guru and Śani transiting or aspecting X, and how sure are those dates?
**3-second read:** solid link bodies under the MD/AD/PD segments say "this lord rules or occupies X"; where solids
stack in all three rows and a transit bar runs beneath, the period is linked to X at every level.

**Placement and size.** Daśā view, lanes panel header gains the segmented `Periods · Bhāva` (A8); `Periods` (the
shipped lanes) stays the default: the panel opens on Periods and Bhāva is the second segment (R11). The treegrid below is unchanged and always visible (with one added column, see
Companion). Card **1100 × 348** (body 272); the tree takes the remaining 325 px (≥ 11 rows + sticky pins).
Columns inside the body: promise card **120** · 16 gap · row keys **28** · time field **W = 902 at 1440, 742 at
1280** (body width − 164).

**Stack** (y from the body top; total 272):

| y | h | Row | Content |
|---|---|---|---|
| 0 | 20 | Top axis | years / months per zoom (DESIGN lane axis) |
| 20 | 38 | MD | label band 22 (Key + `yyyy-mm`) + link body 16 |
| 58 | 8 | MD–AD relation strip | glyph 5 × 4 at each AD start: ▾ when the AD lord stands 6th, 8th or 12th from the MD lord, ▵ when it stands in a kendra, a trikoṇa or the 11th from it (BPHS ch. 52–60; one condition among several, said in `title`); the AD of the MD lord itself carries no glyph. The glyphs are not read out: the spoken list says the relation in words (`the 4th from the Mahādaśā lord, a kendra, trikoṇa or 11th` ⟨format⟩) |
| 66 | 38 | AD | as MD |
| 104 | 4 | gap | |
| 108 | 38 | PD | as MD |
| 146 | 22 | caption band | `Gocara to 10 from Lagna · whole sign · gocara aspects: K. N. Rao` 400 10 `--text-3`, rule 1 px `--line-faint` at 151; short of room `Gocara to 10 from Lagna · gocara aspects: K. N. Rao`, then `Gocara to 10 from Lagna · gocara aspects`, then `Gocara to 10 from Lagna` |
| 168 | 24 | Guru → X | label 12 + bar 10 + 2 |
| 192 | 24 | Śani → X | as Guru |
| 216 | 8 | double-transit bracket | |
| 224 | 4 | gap | |
| 228 | 14 | events band | only when life events exist (request ST1); otherwise the stack is 14 px shorter |
| 242 | 10 | gap | |
| 252 | 20 | bottom axis | |

The table is the first design. The geometry R11 records (INSTRUMENTS-PORT §6.10: relation strip 12, AD at 70, PD at
112, lanes 27, bracket 4, rail 2 after a 2 px gap, body 288) stands, subject to the gates, and adds the **all-three
row** under the PD row, keyed `all 3`: one mark per span in which the MD, AD and PD lords all rule or occupy X (DA1),
a 3 px `--link-solid` bar over the exact span with a 1 × 8 px tick at each end (a span, never a second rail), dotted
where X itself depends on the birth time; a span under 1 px is a single tick. When no such span is in view, the row
shows a pointer to the nearest one, drawn where it fits after birth and clear of the now pin:
`next 2044-10 ±58 d ›` ⟨format⟩ or `‹ last 2000-09` ⟨format⟩, the start month, and ` ±N d` (the spread every boundary
takes at ±U, in the ±U key's figure, `--caution`) only while the birth time is not exact; never `A to B`, which on
this card is a span. With no such span in the life the row reads `none in this life`. The spoken list always names it
(`All three levels linked to X: none in view; the next is <chain> … (press A)` ⟨format⟩), drawn or not; `A` and `⇧A`
go to the next and the last.

**Link body** (16 px under each segment): a 12 px **promise zone**, 1 px gap, a 3 px **negation rail**.
- SOLID (`--link-solid`): the lord rules X or occupies X (whole sign by default; `chalit` variant tag when the
  setting says so; a node conjunct L_X counts as occupying per BPHS 34.16; node co-lordship only under its variant).
- TINT (`--link-tint` with a 1 px `--link-solid` top rule): the lord casts full graha dṛṣṭi on X (all 7th; Ma 4/8, Ju
  5/9, Sa 3/10; nodes per `drishti.nodes`; BPHS 26.2–5), or is conjunct or aspecting L_X.
- EMPTY: none of these. Indirect reasons (star lord, dispositor) are never drawn; they are listed on hover.
- Negation rail (3 px `--text-1`): the lord **rules** the 6th, 8th or 12th from X. In words it is written as
  lordship in the traditional notation, naming which: `L8 from 10` ⟨format⟩ (the lord of the 8th from X) in the
  tree's Link column, beside the river's labels where it fits and in the period inspector; the legend's rail key is
  `L6/8/12 from X` at every width; the spoken list says `also rules the 8th from 10` ⟨format⟩. A bare ordinal or a
  bare `6/8/12` never follows a graha or a link verb: after a graha it reads as the graha's placement, after `rules`
  as a house counted from the Lagna (ruling R-P). The rail is drawn for every such lord, since the lordship is a fact
  (ruling C5): it is also drawn for an 8th lord BPHS 34.2–7 excepts (the Sun or the Moon, or a graha that also rules
  the 1st, 5th or 9th from X) and for the lordships the sources dispute (IR-DA §5, §10 Q3), and then it carries a mark
  that names the exception or the dispute, never hidden. The engine gives the mark as the `qualifier` field of the
  DA1 `dusthana` reason (`'excepted'`, `'disputed'` or `null`, IC §4); the renderer reads it and never parses
  `source`. A rail with a non-null qualifier takes the qualified stroke of §1.5 (dotted, the conditional texture) and
  a small ring at its run's start, open for `excepted`, filled for `disputed`, so the two differ by shape; the link
  legend gains a key for each qualifier present at X, and the tree's Link cell and the period inspector's Link row
  carry the same ring. The rail's title, the spoken list and Copy as text add the words: `excepted (BPHS 34.2–7)`,
  or for a dispute, by the entry's `occupies` and `rules` (rulings C31 and C54), `disputed (PD 15.1 against PD 15.5)`
  for X's own lord in X, `disputed (BPHS 34.2–7 against PD 15.5)` for the lord of X's 5th or 9th in X, and `disputed
  (lordship alone)` for a lord outside X; the title spells out the readings in words (IR-DA §5). A `null` qualifier
  keeps the plain rail.
Solids must stay rare enough to read: S18's port test measures the share of solid lords per level over its generated
charts (DA1 `bhavaLinks`, IR-DA) and fails if solids stop being the exception.

**Promise card** (120 × 272, 12 px text, `kv` grammar; examples for the reference chart, X = 10): `10 Karma · Ar
Meṣa`; `lord Ma in 2` (L_X); occupants `Ju`; dṛṣṭi on X (full only; partial `not drawn`, DESIGN inspector wording);
`SAV <n>` with a 28 px 0–56 bar, its tick at the mean (Σ/12) and the note `mean 28.0`, truncated to one place as
the app's Inspector prints the SAV mean (ruling R-I; a `BAV <tables>` tag where `bavVariant` is not BPHS's;
`savIncludesLagna` is never tagged, as the engine does not apply it, IN-river §1); matter varga
(D9 for 7, D10 for 10; BPHS 7) as `D10: 10th lord <graha> in <n>`; bhāva kāraka (BPHS 32.31–34) as `kāraka Bu`.

**Transit lanes** (whole sign): bar **solid** while the graha transits X's sign, **outline** while it aspects X
(X is the 5th, 7th or 9th sign from Guru; the 3rd, 7th or 10th from Śani), nothing otherwise. Each retrograde exit and
re-entry is its own span (a stuttering passage draws every span). Double-transit bracket:
an 8 px bracket (1 px `--text-2`, end ticks) over dates when both relate to X; default reference X only; variant
`X or its lord's sign` tagged `[modern · unverified]`. The bracket has its own row key, `both`, under the Guru and
Śani keys, and each lane key is centred on its whole lane (sign labels and bar). Transits are computed from birth: the
lanes start at birth and state nothing before it (the pre-birth hatch). An empty lane keeps the window's scope: `no
relation to X in view`, plus ` after birth` when the view holds birth; where that does not fit, `none in view after
birth`; in an after-birth sliver too narrow for either, `none`. The spoken list (`<graha> in gocara: no relation to X
in view[ after birth].`) and the inspector always keep the full scope, and for a period before birth they say the
transits are computed from birth and state none. The caption band's gocara legend shortens before it can meet the
±U key: `in X · aspects X in transit · double transit`, then `in X · aspects X · double transit`, then `in X ·
aspects X · both`; the full meanings stay in the key titles and the spoken list.

**Uncertainty.** Each daśā boundary gets a `--caution-wash` band of half-width |rate(boundary)| × U from request DA2;
until DA2 ships the header shows the engine's single figure `boundaries move −3.8 d per +1 min`
(`seedSensitivity.daysPerMinute`) and nothing is drawn. Pre-birth: hatch; birth: balance chip `Me 14y 2m 3d`.

**Zoom.** Semantic zoom from the whole 120 years to one month (`+`/`−`, wheel, pinch); default = the running MD. A
row's labels show when its median segment is ≥ 24 px; narrower uses the third rung, under 2 px the midline (A1).

**Colour.** Lane fills `--seg-a`/`--seg-b` as the Daśā lanes; selection `--accent-wash` plus the bold accent key;
now pin per DESIGN §4.7. No lord hues, no hatch inside link bodies.

**Motion.** SCRUB on pan/zoom (≤ 8 ms a frame); X or reference change: SHIFT `--dur-shift` (link bodies
cross-fade `--dur-fast`, the promise card's text snaps). No ambient motion.

**Interaction and keys** (one Tab stop for the stack; the X picker and Ref radiogroup are their own controls in the
title row). `←`/`→` sibling period, `↑`/`↓` level, `[`/`]` previous/next boundary, `+`/`−` zoom, `N` now, Enter selects
the period (focus object). Title row: `Ref Lagna · Candra` (radiogroup), `X` (combobox 1–12, each item `10 Karma`
with the English gloss in `title`), `±U` chip (reads the chart's tolerance).

**Accessibility.** `aria-roledescription="bhāva river"`; label `Daśā links to bhāva 10 from Lagna: Mahādaśā Venus
conjunct the lord of 10; Antardaśā Mercury conjunct the lord of 10; Pratyantardaśā Jupiter occupies 10` (the
reference chart: Ma, Ve and Me in Siṃha, Ju in Meṣa); the hidden list gives every segment's link in
words, the rail as `also rules the 8th from 10` ⟨format⟩ and the MD–AD relation in words (the strip's ▵ ▾ are not
read out).

**Companion and linking.** The treegrid gains a column `Link to X` in the legend's words: `rules`, `occupies`,
`aspects`, `with L<X>`, `aspects L<X>`, or `—` (no link, or a period before birth), then the rail's lordship (`L8
from 10` ⟨format⟩) when the rail is on. Its width is its widest cell over both references and every X, so it does not
come and go with X (139 px measured on the prototype's reference charts, rail included); it goes in after Lord natal
only where the Period column's surplus holds it, 1600 px and wider. Below that (1280 and 1440) and with the card
collapsed, the link is read in the river, its titles, the period inspector's Link rows and the column's cells kept for
a screen reader, so the river's facts are always readable as text. Selecting a segment selects the tree row and the
period inspector; the X picker sets the bhāva focus object (the Overview chart fills it if visited).

**Rule line.** `Rules or occupies X: whole sign · dṛṣṭi · AD from MD · BPHS 26.2–5; ch. 52–60` (dṛṣṭi's verses, then the
antardaśā chapters, Sūrya's ch. 52 to Śukra's ch. 60), then the tags `gocara aspects: K. N. Rao` (short
`gocara aspects`; its kind, modern, is said by the kit and drawn in its dashed ring, never written in its words,
IK §11), `ref Lagna` (or `ref Candra`) and `node dṛṣṭi seventh only` (the setting in force in words: `seventh only`,
`as Guru` or `none`). Checks: `MD years 120 ✓ · boundaries contiguous ✓`. No Unverified Badge stands on the line: the
double transit's stands in the caption band beside `double transit` (§1.9, ruling C102). Under Devanagari numerals the
checks take the setting's digits and the citations keep their Latin digits, here and in every title, spoken row and Copy
as text the River writes (ruling C23, §1.10).

**Data.** Exists: `DashaTree` (`periods`, `children`, `startJdUt`/`endJdUt`, `beforeBirth`, `balanceYears`,
`seedSensitivity`), `dashaAt`, `expandDasha`, `dignity.grahaAspects`, `ashtakavarga.sav`, `houses`. Requests:
**DA1** `bhavaLinks`, **DA2** `dashaBoundaryEnvelope`, **DA3** `expandDashaWindow`, **DA4** `dashaLordRelation`,
**GO1** `transitSignSpans`, **GO2** `gocaraAspectSpans`, **GO3** `doubleTransitSpans`, **ST1** `ChartInput.events` (§5).
Opt-in rows (Yoginī, Aṣṭottarī, Cara MD+AD, 82 px each; the body scrolls with sticky keys above 483 px) use the same
link rule on the period's graha (Yoginī `planet`; Cara: the sign's occupants and lord, `[convention]`, no rail).

**States.** Unknown time: the S4 candidate chooser replaces the stack until a candidate is picked. X not resolvable
within ±U (Lagna near a cusp): the promise card says `X depends on birth time within ±15m` in `--caution`, and links
are drawn dotted. Polar Lagna: Ref is forced to Candra and says so.

**Tests.** T-TIME: every boundary x maps to `startJdUt` within 1 s at every zoom; transit bar ends map to the
engine crossing instants within 1 s. T-COUNT: segments per row = engine children in the window; solids = DA1 `rules ∨
occupies` count. T-EQ: the tree's `Link to X` column (or, below 1600 px, the period inspector's Link rows and the
screen-reader cells) equals the river for every visible period; no Link cell, river label, inspector row or spoken
line puts a bare ordinal or a bare `6/8/12` after a graha or a link verb; every rail's ring and words are its DA1
`dusthana` reason's `qualifier` (C5: on the reference chart, Ref Lagna, X = 10, Maṅgala's rail excepted and Guru's
disputed, IN-river §3).

---

### T1-03 Gocara Strands

**Question.** Over the next two years, when does each slow graha cross the natal Moon (and Lagna), how strong is it
there by its own aṣṭakavarga, where does it turn retrograde, and when do Śani's Moon-counted zones begin and end?
**3-second read:** the natal Moon is the horizontal centre line; a strand crossing it is a transit over the Moon,
its backward dips are retrogrades, and its thickness says how many bindus it has in that sign.

**Placement and size.** Transit view, left card: **640 × 683 at 1440**, **480 × 683 at 1280** (body 607). The
right column keeps the shipped transit wheel (natal ring + transit ring) and the gocara table: **450 px** wide at
both widths. Inside the body (606 / 446 px wide): gutter **56** (signs, houses, SAV) · plot width **P = 550 at 1440, 390 at
1280**.

**Geometry (F5).** x per F4 over the window [t₀, t₁) (default: now − 12 months to now + 24 months). y: plot height
**H = 552 px for 390°** (1.415 px/°, printed on the axis): the reference λ_ref (natal Moon by default) is the vertical
centre; y = H/2 − k·wrap(λ − λ_ref) with wrap into [−180°, 180°) and k = H/390; the 15° beyond each seam (above +180°,
below −180°) repeats the opposite edge at 35 % opacity as a ghost margin, so a strand crossing the seam is never
cut without context. The seam is always opposite the reference (it can never fall in the Sāṛhe Sātī span, which is
centred on the reference).

| Band (y from body top) | h | Content |
|---|---|---|
| 0 | 552 | plot |
| 552 | 4 | gap |
| 556 | 16 | Śani zones lane: Sāṛhe Sātī merged spans with phase ticks 1/2/3, Aṣṭama, Kaṇṭaka (from `TransitLedger.saturn`) |
| 572 | 4 | gap |
| 576 | 24 | time axis (months; years at January) |

**Marks.**
- Sign bands across the plot alternate `--chart-fill` / `--seg-b`; boundaries 1 px `--chart-line`.
- Gutter (56): sign abbreviation, house number from the reference (`1`…`12`, the inclusive count of GO6), SAV
  numeral of the sign.
- **Staff lines**: natal Moon 1.5 px `--text-2` (the centre), natal Lagna 1 px `--lagna`, up to 3 user-pinned natal
  grahas dash 2/2 `--chart-line`, each labelled at the left inside the plot (knock-out chip).
- **Strands**: Śa, Ju, Ra, Ke by default; Ma and Su offered for windows ≤ 36 months; Mo, Me, Ve for windows ≤ 3
  months. Path from engine samples (request GO4), sampled so no chord deviates more than 0.25 px.
  - Width = the graha's own BAV in the sign being transited, in three classes: < 4 → 1.25 px, = 4 → 2.25 px, > 4 →
    3.5 px, with the integer in a 600 10 chip at each sign entry. The split at 4 of 8 is tagged `[convention ·
    unverified]`.
  - Retrograde stretches: dash 4/3. Stations: open circles r 2.5, 1 px, with `R` or `D` 600 10 px beside them (engine
    `TransitStation`). A letter's nearest mark is its own station, nearer by at least 2 px than any other mark. Where
    no such place is free, a 1 px leader ties the letter to its circle, and the letter stands at least 8 px from every
    other mark (also across the staff line from its station). A kakṣyā gutter dot fused with the circle does not
    block the leader; the leader stays 0.5 px clear of its ink.
  - Rāhu and Ketu: double hairline, no width class, no stations, the chip says `no aṣṭakavarga`.
  - Each strand is labelled at its left end and after every seam crossing (packed; never on another strand). A strand
    that runs within 2.5 px of another everywhere it could be named (Śani on Ketu's double hairline) is named beside
    the joint ink by a partner label whose title says the two run as one line. Where no slot beside the joint ink is
    free, the partner label is tied to it by a 1 px vertical leader that starts on the strand's own line where the
    partner runs within 2.5 px and crosses no third strand. No leader runs behind a label, a chip or a pill (a
    leader broken around another graha's text reads as that graha's).
- **Natal contacts**: where a strand meets a staff line, a 6 px ring numbered `1`, `2`, `3` for the passes (direct,
  retrograde, direct) from request GO5; a true-node strand's ring shows its pass number, which can exceed 3 (IR-GO
  §5.3). A numeral is never set across a staff line (ruling C19): where a contact group has no room for its numeral
  beside it or on a leader, the group is counted (`contactsLeft`), and its passes are in its rings' titles and the
  spoken list (IN-strands §4).
- **Background** (radiogroup `None · Kakṣyā`, default None): Kakṣyā adds the 8 sub-bands of 3°45′ per sign as
  `--line-faint` hairlines and, for the focused graha, a 3 px dot in the gutter for every kakṣyā where its natal
  prastāra bindu is 1 (owner of kakṣyā detail: T1-05).

**Colour.** Ink only; the cursor and selection in accent; Lagna saffron; no hues.

**Motion.** Pan and zoom on x only (SCRUB). Hover draws a 1 px `--text-3` preview line with the date; click commits
the **view instant** (§1.8), which moves the transit ring of the wheel in the companion column. Reference change
(Candra ⇄ Lagna ⇄ Meṣa 0°): SHIFT `--dur-shift`, the plot translates vertically along the wrap.

**Interaction and keys.** `←`/`→` move the instant 1 day (`⇧` 1 month), `[`/`]` previous/next event (station or
crossing; the title row's `Station [ ]` stepper, I5), `+`/`−` zoom, `↑`/`↓` focus the next strand (the graha becomes the focus object), `N` now, `R` cycles the
reference. Title row: `Ref Candra · Lagna · Meṣa`, `Bodies` menu, `Background` radiogroup.

**Accessibility.** `aria-roledescription="graphic ephemeris"`; label `Transits from <start> to <end> against the natal
Moon: Saturn enters the natal Moon's sign <date>; retrograde <date> to <date>; …`, built from the engine events;
the ledger table is the spoken list.

**Companion and linking.** The transit wheel shows positions at the view instant; the gocara table (`GocharaRow`:
house from Moon, favourable, vedha) and the ledger rows. Selecting a strand selects the graha everywhere; selecting
a ledger row moves the instant to its `jdUt`. On the transit wheel the retrograde marker on both rings is the shipped
`markerText` (व under Devanagari labels), set as the shipped superscript 1 px after the graha token, never a separate
word: R raised 1.7 px, व raised until its headline stands 2 px over the name's. The transit ring carries R only, with
no combust marker, as the shipped transit wheel does; the gocara table's R/C column carries both.

**Rule line.** `Longitude ↑ · centred on natal Candra · 1 px = 0.71° · BAV width split at 4 [convention] ·
Phaladīpikā 26 (gocara)` + `[nodes: mean|true]` `[Sāṛhe Sātī: <basis>]`. Checks: `Ketu = Rāhu + 180° ✓ ·
stations = ledger ✓`.

**Data.** Exists: `TransitLedger` (`events` stations and crossings, `initial`, `saturn` cycle with `sadeSati`,
`ashtama`, `kantaka`, `dhaiya`), `GocharaRow`, `KakshyaRow`, `ashtakavarga.bav`, `prastara`. Requests: **GO4**
`transitSeries`, **GO5** `transitContacts` (§5).

**States.** Unknown time (§1.1 item 8): no Lagna (no Lagna staff, contacts, reference or house column). The natal
Candra is its range over the birth date (`unknownTime.arcs`): two edge staff lines and the band between, contacts with
both edges, the caption `natal Moon varies within the birth date`, and the range in the caption and the spoken list
(never a noon degree). Every other natal graha that moves 1′ or more over the day is drawn as its day range on the
companion wheel and cannot be pinned as a staff line. The aṣṭakavarga follows T1-05's unknown-time rule (one rule for
both, States there): every sign's BAV and SAV take the Lagna's point at some hours of the day and not at others, so
the strands keep one width with no BAV chips and the gutter shows no SAV (until AV5 gives the day's ranges); under
`Background: Kakṣyā` the focused graha's kakṣyā dots are drawn where their prastāra cell holds all day and as dotted
`--caution` open dots where AV6 lists the cell (`ashtakavarga.prastara.<focus>.<C>.<s>`, ruling C9, IR-AV §6.5). Clipped
search (`TRANSIT_SEARCH_CLIPPED`): the Śani lane says so at its open end. Ephemeris range end: the plot stops with a
`beyond ephemeris` label.

**Tests.** T-ANG: for 200 random instants per strand, |y − y(engine λ)| ≤ 0.01° × k. T-TIME: station circles and sign
crossings within 1 s of `TransitEvent.jdUt`. T-COUNT: stations and crossings drawn = ledger events in the window.
T-EQ: BAV chips = `ashtakavarga.bav[g][sign]`; zone spans = `saturn.*.merged`.

---

### T1-04 Varga Strata

**Question.** For each graha, which vargas carry its Viṃśopaka score and which pull it down, and how does the score
add up?
**3-second read:** each stratum is a skyline whose column widths are the scheme's weights and whose heights are the
graha's vishwa points in that varga; the filled area **is** the score (Σ weight × vishwa / 20), and the level line
across it marks the score as a height, so tall strata are strong and a low wide column shows the costly varga.

**Placement and size.** Vargas view, third segment of `Grid · Matrix · Strata` (A8); Grid stays the default; `⇧S`
selects Strata (R2: `s` keeps cycling the chart style on Vargas), as do the segment and the palette command. The whole
canvas: the card is the canvas's width and **683** high (body 607). Columns: row keys **64** · 20 (axis labels) · strip
**S = body width − 192** · 12 · score column **96**. In the app the canvas scrolls (the card and the Viṃśopaka bala
table under it are taller than the window) and its classic scroll bar takes 9 px, so with the inspector docked the body
is **1057 at 1440 (S = 865)** and **897 at 1280 (S = 705)**, as the e2e measures them; with no scroll bar it is 1066 and
906 (S = 874 and 714), and the geometry and the label rule hold at all four bodies. The card's least width
(`data-min-w`) is the 1280 card as the app gives it, body 897 + 32 = **929** (IN-strata §1; ruling R-E). The narrowest
Ṣoḍaśa column (weight ½) is S/40 = 21.6 px at 1440 and 17.6 px at 1280. Such a column is narrower than a pointer target
(I6): its hit areas are laid out so that each is ≥ 24 × 24 px or meets the WCAG 2.5.8 spacing exception (adjacent
narrow columns never share a 24 px circle), and the keyboard reaches every cell.

**Why area is allowed here (the one exception to "area never encodes quantity").** Viṃśopaka is literally Σ wᵢ·vᵢ;
each rectangle is one term of the rule, so the area is the computation, not a stand-in for it. The total is also
given as a position (the level line) and a numeral.

**Geometry.** Column j (in the engine's `contributions` order) has width w_j = S·weight_j/20 and starts at the sum of
the previous widths. Stratum band height **h = 52 px** for vishwa 0–20 (2.6 px a point); the step in column j rises
h·vishwa_j/20 from the band bottom. Level line at h·score/20 (the mean height equals score/20 exactly, because
Σ w_j·vishwa_j/(20·S) = score/20).

| y (from body top) | h | Row |
|---|---|---|
| 0 | 24 | header keys `D1` … `D60`, 600 10 px, packed over the true column centres (`pack1d`, 4 px apart; R9) |
| 24 | 12 | leaders, 1 px `--chart-line`, only for a key packed off its column (one whose centre is max(1.5, w/2) px or more from its column's true centre; a key still over its column has none): a straight slant from 2 px under the key's centre to the column's true centre (IN-strata §2) |
| 36 + 72·i | 14 | label band of graha i: the varga sign abbreviation 500 10 px centred in each column; a 1 px `--line-strong` outline around it, the Matrix's ring ink, when its sign is the D1 sign (`sameAsD1`; on D9 the engine's `vargas.vargottama`), as the Matrix does |
| 50 + 72·i | 52 | stratum: band top dash 2/2 `--chart-line` (vishwa 20), bottom 1 px `--chart-line` (0); step fill `--strata-fill`, step edge 1.5 px `--chart-frame`; level line 1 px `--text-1` |
| 102 + 72·i | 6 | gap |
| 540 | 32 | Rāhu and Ketu, when the scheme's `vimshopaka` has no entry for them: 16 px glyph rows (17 under Devanagari labels): sign abbreviations with the Matrix's same-sign ring and, under `markers.nodesDignity`, its arrows; no strata |

Seven strata (Su … Sa) end at 540; the node rows at 572; 35 px spare. Dignity: an arrow (↑ exalted, ↓ debilitated,
from `VargaPosition.dignity`; the Matrix's own arrow) inside the column's step; for D2 under the Parāśara method and
for D30 the column also shows the lord's abbreviation (`VargaPosition.lord`), because the dignity there is read by
lord, the lord and the arrow side by side (the lord first, the pair centred in the column), so a D2 or D30 in its
exaltation or debilitation sign keeps the mark the Matrix draws. The marks stand on one line per stratum placed by
their measured ink (IN-strata §3). The step is ≥ 13 px (viśva ≥ 5) only under the default dignity mode: a step too low
to hold its marks (the debilitated column under `vargas.vimshopaka.dignityMode = exaltMtOwnFull`, which scores viśva
0; a viśva-5 column with nine strata; a Devanagari lord on a viśva-5 step) stands them on it, 1.5 px clear above the
step edge's ink, so every mark the Matrix draws for a scored graha is drawn. A mark the column cannot hold within
w − 4 px is left to the cell's name and counted (`marksLeft`). Score column: the score `9.82` 600 12 px at the level
line's y; beside it, where it fits, `band k of 4` 400 10 px `--text-3` (R9: the k-th of the four grade bands of
BPHS 7.26–27, lowest first; `band k of 8` under the `santhanam8` grading, IN-strata §3); the grade word
(`VimshopakaPlanet.grade` in the app's words, `vargaView.ts` `GRADE_WORDS`: Not auspicious, Some good effects,
Middling, Wholly favourable) under the score 400 10 px `--text-3`, over it when a low score leaves
no room below, else the first line over and the rest under. A band that does not fit beside the score takes its own
line after the word. A block's lines stay inside its own stratum's row (the top of its label band to its base); for
the last stratum they also stay 4 px clear of the first node row. Every grade title carries the app's
`gradeBandsTitle('bphs4')`; the bands are BPHS 7.26–27's; which band a score of exactly 5, 10 or 15 takes is an app
convention, UNVERIFIED (vargas §7.3). The host surfaces carry the score as their rows allow (IN-strata §9): the
Matrix's score cell carries the score text alone, its grade in the Viṃśopaka bala table under it; the Grid's
Viṃśopaka side card carries the score text and its bar, the grades in each row's title; the wide table (the
Viṃśopaka bala table) shows the word alone (a day's span: `bands a–b of 4`) under a Grade head titled with
`gradeBandsTitle`. Axis labels `20 · 10 · 0` 10 px left of the first stratum only.

**Unknown birth time** (§1.1 item 8). The strata draw the day from request **VA2** (`vimshopakaDayRange`, from the
engine's unknown-time Viṃśopaka walk), by lookup (D24; IN-strata §4). The step is each varga's lowest viśva of the day
(`vishwa.lo`), so the filled area is Σ of the day's lowest points, at or under the lowest score. A column whose viśva
VA2 gives as a range over the day (`vimshopakaDayRange[set][P].contributions[j].vishwa.lo < hi`, an *open* column)
draws a `--caution` band with a dotted outline (the conditional texture) from its step up to its highest viśva
(`vishwa.hi`); a column whose viśva holds draws its known step. Which columns are open is VA2's lookup alone, never the
sign, dignity or part keys: the dignity key is the dignity label shown, not the relation to the sign's lord that
decides the viśva (IN-strata §4). The score is the day's range between two level lines (`score.lo`, `score.hi`),
printed `lo–hi`; a score that holds is drawn as known. A grade the day holds stands as a known grade does; a grade that
changes over the day reads `bands a–b of 4` and prints no grade word (none holds), the grades' words in the band's
title. The marks stand in the step at `vishwa.lo`, on it or over a level line, clear of both level lines and, where
they can, of an open column's band top (whose dotted top breaks under marks that cannot); a column whose marks no
height keeps clear of the two level lines leaves them to the cell's name, counted, as a mark too wide for its column is
(IN-strata §4: every arrow the Matrix draws for a scored graha is drawn, and every lord under the default settings,
over the unit tests' eleven unknown-time charts, the four sets and both scripts). An open column's cell name gives
`viśva lo to hi over the birth day` and no points (the engine gives no range of them). A sign the day decides, and its
marks, are drawn as the Matrix draws them, `--text-3` over the varies rule (W18), titled; a sign key marks only the
sign's label. The area drawn is not the score, so the rule line's what reads `Viṃśopaka = sum of weight × viśva / 20 ·
area = the day’s lowest points` and the caption `width = weight · height = lowest viśva · area = lowest points`. Where
the chart has no day range of a scored graha, or one that is not the record's (an engine without VA2), the card is
withheld by the `viśva day range` check (IN-strata §5), and no noon value stands in for a range (R-K). The host
surfaces print the same day (ruling C7): the Matrix's score cell, the Grid's Viṃśopaka card, the Viṃśopaka bala table
and S16's Strength Viṃśopaka panel print VA2's day range (`lo–hi`), the score alone where `lo = hi`, and `undetermined`
(the shared Varies mark and its title) where VA2 gives none; none prints the working moment's score under a varies
mark. The aṃśa group, which no engine day range covers, keeps the shared varies mark (W16).

**Label rule.** A column label shows only if it fits with 2 px each side; otherwise the sign is in the cell's
accessible name (and the Matrix, one key away, shows it), and the scene counts it (`labelsLeft`). At 1280 every Latin
Ṣoḍaśa abbreviation (≤ 13 px) fits the 17.6 px column, and the audit fails if any does not; a Devanagari abbreviation
wider than a ½-weight column less 4 px is left to the cell's name, counted (IN-strata §3).

**Colour.** `--strata-fill` (A5) and ink; selection: the focused graha's row key `--accent` and its row
`--accent-wash-2` with a 2 px `--accent` edge at the body's left (the tables' selected-row edge: selection never rests
on colour alone); a hovered column, and a hovered graha's row that is not the focus, `--bg-hover` across all strata
(`--accent-wash-2` is the focus row's, so a hovered column in it would read as a second focus). No dignity hue. Under
Increase Contrast (I6) the band top, the base and the leaders take `--line-control` and the step edge is 2 px, so the
skyline stays the one heavy line (IN-strata §3a).

**Motion.** Set change (the title row's `Varga set` control, `Ṣaḍvarga · Saptavarga · Daśavarga · Ṣoḍaśavarga`,
each option's count in its name and title; one option list with the Viṃśopaka bala table's control, both writing the
tab's one set): MORPH `--dur-morph`; widths and step heights interpolate, columns leaving shrink to 0 and fade,
entering ones grow from 0; labels snap at the end. A change from the table's control commits at once. Everything else
snaps. The on-screen word is **set**, never "scheme": the view bar's `Scheme` names the varga calculation methods
(IN-strata §5; the specs keep "scheme", vargas §7.1).

**Interaction and keys.** Arrows move cell by cell (row = graha, column = varga), as the Matrix; Enter opens the
enlarged varga chart (R13: Vargas has no slots, so there is no `⌥1–3`); hover a column highlights it in every stratum;
the focus object follows the row's graha.

**Accessibility.** `role="group"`, `aria-roledescription="viṃśopaka strata"`; cell name `Jupiter in D9: Vṛṣabha, viśva
5 of 20, weight 3, 0.750 points`; row name `Jupiter: 9.82, <grade>, band <k> of 4 (<band range>)`, the grade in the
app's words and the range as `gradeBandsTitle` words it (`Jupiter: 9.82, Some good effects, band 2 of 4 (5 to under
10)`; under an unknown birth time `Jupiter: <lo> to <hi> over the birth day (the birth time is unknown), <grades>,
bands <a> to <b> of 4` ⟨format⟩, from VA2, and a score that holds read as known; with no day range, the card withheld,
the spoken list reads `Jupiter: undetermined over the birth day (the birth time is unknown)` ⟨format⟩ where the score
key is listed) (Ṣoḍaśavarga; scores `truncFixed` 2 and points 3, and the word
`viśva`, as the Vargas table).

**Companion and linking.** Grid and Matrix (same cells, T-EQ), the Viṃśopaka side card. The companion on screen with
the strata is the Viṃśopaka bala table under the card (T-LINK): a hover on a cell washes its column across every
stratum and the table's row of its graha; a hover on the table's graha marks that graha's cells; a click, Space or
Enter on either selects the graha in both and in the inspector. The Matrix is not on screen with the strata, so it
shares no hover; it shares the focus graha and every sign (IN-strata §7). Graha row = focus object.

**Rule line.** `Viṃśopaka = sum of weight × viśva / 20 · area = score · Bṛhat Parāśara Horā Śāstra 7.17–27` (the
bundled faces have no Σ; the source is the text's ślokas, the spec's sections in the tags' titles) + `[set <set>]`
`[grading <BPHS 7.26–27 | Santhanam>]`, each varga's method tag where not default (`D2 parivṛtti`), and each
Viṃśopaka setting in force that changes the drawn values and that vargas §7 marks disputed, UNVERIFIED or the app's
own (IN-strata §5). Caption (§1.2, the card's note):
`width = weight · height = viśva · area = points · level = score`; no legend row (nine strata leave no row for one,
and each mark is named where it stands); under an unknown time the rule line and the caption read as Unknown birth
time says. Checks: `weights sum to 20 ✓ · points sum to score ✓`, and under an unknown time `viśva day range ✓ · no
noon area ✓` (IN-strata §5).

**Data.** Exists: `vargas.vimshopaka[scheme][p]` (`score`, `grade`, `contributions[]`: `varga`, `weight`, `sign`,
`signLord`, `vishwa`, `points`), `vargas.vargottama`, `vargas.charts[v].positions[p]` (`dignity`, `lord`, `method`).
Request **VA1** `SensitivityResult.vargaCells` adds the birth-time layer: a column whose sign changes within ±U gets a
dotted `--caution` underline on its label and `D60 Sg → Cp at +3:12` in `title`; nothing until VA1 ships. Request
**VA2** `vimshopakaDayRange` (unknown birth time): per scheme and graha, the lowest and highest score over
`unknownTime.window`, every grade the day takes, and per contribution the lowest and highest viśva; it has shipped, and
a chart without it withholds the card under an unknown time (above). The keys `vargas.vimshopaka.<scheme>.<P>` and its
`.grade` (which the `viśva day range` check holds VA2 to), `vargas.<K>.<P>`, `vargas.<K>.<P>.sign` (K ≠ D1; they
mark a sign's label) and `vargas.<K>.<P>.dignity` exist (unknown-time spec, Viṃśopaka walk); none of them opens a
column.

**Tests.** Σ w_j = S ± 0.5 px; each w_j = S·weight_j/20 ± 0.25 px; each step = h·vishwa_j/20 ± 0.25 px; filled area
/ (S·h) = score/20 ± 1e-4; level line ± 0.25 px; columns = `contributions.length`; T-EQ signs and marks = Matrix
cells; T-LINK both ways with the Viṃśopaka bala table; at the four bodies of Placement. Unknown
time (T-STATE), with VA2: each step = h·`vishwa.lo`/20 and each band top = h·`vishwa.hi`/20 ± 0.25 px, or, where a level
line's or the stratum top's ink stands within 1 px over that height, that line's near edge, at most 1.5 px over it; the
two level lines at `score.lo` and `score.hi` ± 0.25 px; the printed range and `bands a–b of 4` = VA2's; a column is open
exactly where VA2's `vishwa.lo < hi`; no noon score, viśva or grade in the drawing, the row name, the Matrix cell, the
side card or Copy as text; the Matrix score cell, the Grid's Viṃśopaka card, the Viṃśopaka bala table and S16's Strength
Viṃśopaka panel print VA2's range, the score alone where `lo = hi` and `undetermined` where VA2 gives none (C7), read
against VA2 and known-time charts of the birth day, never against the renderer's own rule. Without VA2 (a fixture
with none): the `viśva day range` check withholds the card, and the spoken list, the inspector and the table read
`undetermined`.

---

### T1-05 Kakṣyā Field

**Question.** Where in the zodiac does each graha carry bindus, slot by slot, and when a graha transits a sign, is the
3°45′ kakṣyā it is in one that gave it a bindu?
**3-second read:** strokes are bindus at their true place in the sky; a dense band of strokes is a strong stretch for
that graha; the solid transit triangle sits on a stroke, the hollow one on an empty slot.

**Placement and size (ruling R-O).** Strength view, segment `Ṣaḍbala · Aṣṭakavarga` (A8), Aṣṭakavarga: the field card
on the left; the right column holds the shipped BAV/SAV grid (`AvGrid`) above the prastāra table (`prastaraRows`,
`KAKSHYA_ORDER`), both at their shipped widths (I1). Measured from the app's CSS (`styles/views/ashtakavarga.css`),
the grid's panel is **576 px at 1440** (corner column 52, twelve 34 px sign columns, total column 62, 2 px between
columns, 14 px panel padding each side) and **516 px at 1280** (its tier below 1440 px: 46, 30 and 56), and the
prastāra table uses the same columns. In the 1100 / 940 px content box (DESIGN §2.3), less the view's 8 px column gap
(`.av-cols`, as shipped), the field card is **516 × 683 at 1440** and **416 × 683 at 1280**, so, less the card's 14 px
side inset each side (the host's rail, ruling C12, in place of §1.3's 16 px padding; its 1 px line is a shadow outside
the layout), the field is **F = 488** and **F = 388**; beside a classic 11 px scroll bar (a mouse, and the e2e's window)
the card is 505 and 405 px and F = 477 and 377 (IN-kakshya §1); radii × F/600, text unscaled,
except that the sign band never narrows under the 30 px its two 10 px text lines need: below that the rim stays at F/2
and the disc inside the band (the SAV track, the rings, the hub) scales by (F/2 − band)/266 instead (the frozen
prototype's `scaleOf`). F = 600 stays the reference geometry of the table below. Why: the first design assumed a 456 /
384 px right column (a 48 px key, 28 px sign columns, no total column); the shipped grid is wider, I1 keeps it at its
designed width, and so the field takes what remains: F = 388 is the largest F the 1280 row leaves beside the shipped
grid. Field mode is offered at both widths (I1: never a squeeze). In place it holds only while its audits hold and its
transit pins keep at least half their designed size at their longitudes (Transit markers). The prototype's pin measure
(05, `PIN_LEGIBLE`, `fieldScale`) gives 0.33 of full size at F = 365, 0.72 at F = 451 and 0.98 at F = 525, so at
F = 488 the pins keep about 0.8 and Field is expected to hold in place at 1440, and at F = 388 they keep about 0.4
(between the 365 and 451 measures): Field does not hold in place at 1280, so there `G` opens Field as the F = 600 card
(I1). Where Field does not hold in place, it is a card the user opens (§1.1 item 6): `G` opens the field card at
F = 600 across the canvas row, the grid and the prastāra follow below it at their shipped widths (the workspace
scrolls), and `G` or `esc` closes it; Graha mode stays in place. A note in place of Field (`Graha only`, the frozen
prototype's 1280 form) is not the port's (INSTRUMENTS-PORT §9.2). Stamp and Śodhana are offered from F = 320
(`HUB_F`); below it (short windows: 1366 × 660, or 1280 × 800 under a state's banner) both are omitted and a visible
note, `no Stamp, Śodhana`, says why in its title. The clipped and `[data-min-w]` audits guard it.

**Geometry (F1, centre (300, 300), radii at F = 600).** Slot k (0…7) of sign s covers λ ∈ [30s + 3.75k,
30s + 3.75(k + 1)), and its lord is `KAKSHYA_ORDER[k]` (Sa Ju Ma Su Ve Me Mo As).

| Ring | r | Content |
|---|---|---|
| Sign band | 270–300 | `Ar 29`: abbreviation 500 10 px and the SAV numeral 600 10 px at r 285 |
| SAV track | 232–266 | per sign one radial bar of constant 8 px width (R7) at the sign's mid-angle, from r 232 outward, length 34·SAV/56 px, in its 0–56 lane outlined 1 px `--line-strong` (so a bar reads as a share of its track); mean circle at Σ/12 dash 2/2 `--chart-line`, labelled once `mean 28.0` (Σ 337 / 12, truncated to one place as the app's Inspector prints the SAV mean; ruling R-I); 25 and 31 circles 1 px `--line-faint` only when `display.av.savBands` |
| BAV rings (Field mode) | 130–228 | 7 rings of 14 px, outer to inner Sa 214–228, Ju 200–214, Ma 186–200, Su 172–186, Ve 158–172, Me 144–158, Mo 130–144 (orbit order, like the kakṣyā order); separators 1 px `--chart-line` |
| BAV ring (Graha mode, default) | 150–228 | one ring, the focused graha's (Su when no graha is focused) |
| Hub (loupe) | 0–126 | see below |

Marks: where `prastara[target][KAKSHYA_ORDER[k]][s] = 1`, a radial **rekhā** stroke 1.5 px `--text-1` (2 px in Graha
mode) at the slot's mid-angle, from r_in + 3 to r_out − 3. Empty slots draw nothing, or a 2 px `--text-3` dot under
`display.av.pointGlyph = 'rekha-bindu'`. Sign spokes 1 px `--chart-frame` from r 130 to r 300; slot boundaries are
4 px `--line-faint` ticks at each ring's edges (never full lines). Lagna: one 1.5 px `--lagna` radial from r 126 to
r 300, broken around labels, and broken beside a rekhā stroke or SAV bar it would touch, keeping 1 px of background
from their ink (the stroke and the bar are facts and stay whole; the radial reads as passing beneath them). Under a
transit pin, the pin's own slot's stroke is drawn only where at least 6 × its half-width stays clear (4.5 px for the
1.5 px Field stroke, 6 px for the 2 px Graha stroke); otherwise it is left out, the pin stands for the point, and
`data-cover` records it for T-COUNT and T-EQ. A pin never hides a neighbouring slot's stroke and never leaves its
longitude to make room. In Field mode the hub key reads `outer to inner: Sa Ju Ma Su Ve Me Mo` (W3: no text arrow), and hovering a
ring names it in the loupe's readout (the knock-out chip at 12 o'clock first designed here is not drawn: ruling C11,
Accepted deviations).

**Loupe** (hub). A 90° fan (× M angular; framed 1 px `--chart-frame`, caption `× M` ⟨format⟩) pointing toward the
focused sign (hover, arrows, or the transiting graha's sign): 8 slots of 3.75° × M (11.25° at × 3), contributor
abbreviations 500 10 px at r 106, marks between r 48 and r 92 (Graha: one band; Field: 7 sub-bands of 6.3 px), and the
lines `Ar · SAV 29` over `Ju BAV 6` (one line where it fits) inside the fan's inner arc (r < 48, scaled with the disc as
Placement says: about 96, 77 and 59 px across at F = 600, 488 and 388); an S10 unit test fits them in the hub at F =
600, 488, 477, 388 and 377, in Latin and under `labels=hi`. M is derived, never stated: the smallest integer from 3 up
at which every two neighbouring slot lords clear one another on their radius r (11 px inside the fan's rim, 106 px at F
= 600), that is, at which the chord 2·r·sin(M·3°45′/2) is at least hypot((w₁ + w₂)/2 + 1, h + 1), with w₁ and w₂ the two
labels' measured ink widths and h the taller ink height, in the label mode's script. At F = 600, × 3 gives a chord of
2·106·sin(5.625°) = 20.78 px, within 0.1 px of the prototype's measured Latin need (about 20.8 px; Devanagari about 16.3
px), so the rule, run on the port's own measures, decides between × 3 and × 4 there.

**Transit markers** (at the view instant): each of Su…Sa transiting gets a triangular pin at the outer edge of its own
ring, its tip at its longitude: **10 × 9** on the Graha ring and **6 × 4.5** on a 14 px Field ring (R7; both × F/600
with the ring; a blind read took the first design's 8 × 7 Graha pin as weaker than the bars and the Lagna), **solid**
when `KakshyaRow.bindu = 1`, **outline** when 0. A chip beside the focused graha's marker gives the next entry into a
slot with a bindu (`next bindu kakṣyā 2027-02-11`, request AV1), with a dashed pin at that slot's middle.

**Derive.** Two steppers in the title row, each DERIVE with `--dur-explain` per step:
- **Stamp** (needs AV3): for the focused target graha, the 8 contributors in kakṣyā order; each contributor's offset
  pattern (houses from its natal sign that give a bindu) appears as a 12-cell ring at the hub edge, rotates (MORPH)
  by 30° × its natal sign, and its bindus drop into slot k of every sign; a count chip accumulates to the BAV total.
  Each of those is its own user-advanced step of ≤ 480 ms (appear, rotate, drop), never one composite step (R6).
- **Śodhana**: the sign-band numerals step raw BAV → after trikoṇa (`ashtakavarga.trikona`) → after ekādhipatya
  (`ashtakavarga.ekadhipatya`), the branch taken per sign in `title` (needs AV2 `shodhanaTrace`; counts alone ship
  first; the prototype reads AV2 as `av.shodTrace`, generated from the oracle). The hub names what each step did to
  the focus row, per trine and per pair: the branch and its condition (`Ge 3 → 0: empty, smaller` ⟨format⟩); a node
  counted as an occupant where that changes a pair, flagged `(unverified)`, with the result without the nodes in the
  title; the equal-one-occupied convention branch (`emptyToZero`) in the outlined `conv` chip. A numeral's title gives
  its branch (Karka and Siṃha: `one lord, never reduced`). On small hubs (from `HUB_F`, F = 320, to about 365) the
  readout uses compact forms and always names what fired: step 1 `4 trines reduced` ⟨format⟩ or `3 trines reduced, 1
  kept` ⟨format⟩; step 2 the nodes' flag (`Ke counts (unverified)` ⟨format⟩, `nodes count (unverified)`, at least
  `nodes (unverified)`), the signs changed as before → after (`Ge 3 → 1 · Sg 3 → 1` ⟨format⟩, a change made by the
  convention in the outlined chip), then `N pairs reduced`. Each compact line's title is the step's whole account; the
  spoken list and the announcement keep the full trace. Under Devanagari labels a line's Devanagari names and its
  Latin words are separate texts, each with its own `lang`.

**Motion.** Mode change Graha ⇄ Field: MORPH (rings re-radius along r). Focus change in Graha mode: marks cross-fade
`--dur-fast`. Instant change: triangles re-sampled (SCRUB).

**Interaction and keys.** One Tab stop (`role="grid"` over 12 signs × rings); `←`/`→` sign by sign (in sky order),
`↑`/`↓` ring (Field) or graha (Graha); Enter makes the graha the focus object; `D` steps the active stepper; `G`
toggles Graha ⇄ Field in place, or opens and closes the Field card where Field does not hold in place (Placement); `G`
never does nothing.

**Accessibility.** Cell name `Jupiter's aṣṭakavarga in Meṣa: 6 bindus; kakṣyās with a bindu: Saturn, Jupiter, Sun,
Venus, Mercury, Lagna`; transit marker `transit Jupiter in Siṃha, kakṣyā of Saturn, no bindu`.

**Companion and linking.** Hover a sign → the AvGrid column; a ring → the AvGrid row; a slot → the prastāra cell
(target g, contributor c, sign s). Focus graha shared with the Ṣaḍbala segment and the whole tab.

**Rule line.** `Kakṣyā 8 × 3°45′ in the order Sa Ju Ma Su Ve Me Mo As · ring = whose BAV · stroke = a point from
the kakṣyā’s lord · transits §6.1` + `[BAV <bavVariant>]` `[glyph <display.av.pointGlyph>]`; the classical citation is
added when request AV4 supplies it. Checks: `Σ SAV <expected> ✓ · BAV 48/49/39/54/56/52/39 ✓ · 96 slots ✓`. Under
Śodhana the three rule tags carry their condition in short form: `two zeros: no change`, `empty greater: make
equal`, `equal, one occupied: empty → 0` `[conv]`; the occupants tag stays `unverified`. On a line under 656 px (every
card width up to 602) they group as `rules (3)` (`Śodhana rules (3)` where it fits), each rule in the chip's title,
the titles prefixed `Setting in force.`

**Data.** Exists: `ashtakavarga` (`bav`, `sav`, `prastara`, `trikona`, `ekadhipatya`, `expectedTotals`,
`invariantsOk`), `KakshyaRow`, `KAKSHYA_ORDER` (`src/shared/astro/kakshya.ts`), `display.av`. Requests: **AV1**
`nextKakshyaBindu`, **AV2** `shodhanaTrace`, **AV3** `bavOffsets`, **AV4** source citation, **AV5** SAV ranges for
unknown time, **AV6** per-contributor and per-cell unknown-time keys (`ashtakavarga.prastara.<C>` and
`ashtakavarga.prastara.<P>.<C>.<s>`; States); **GO1** sign spans (the loupe's default sign, and with it the kakṣyā slot,
at the view instant; never from GO4, whose interpolant may fall in the other sign near a boundary: IR-SKY R2), **GO4**
transit series (the transit triangles, at the view instant).

**States.** `invariantsOk = false` or a total mismatch: fail closed (§1.9). Unknown time (§1.1 item 8; one rule with
T1-03 States and INSTRUMENTS-PORT §6.2 and §6.6): a slot is **open** where its own prastāra cell can change over the
birth day: only a contributor whose sign changes can open slots (`As` where the Lagna takes two signs over the window,
which can fail in a date-line window, AV6-GUAM; a graha where its sign changes during the day, the Moon whenever
`unknownTime.moonSigns` has more than one entry), and only in the cells whose bindu differs between its signs (ruling
C9; IR-AV §6.5: on Chennai 1980-03-16 AV6 lists 50 of the Moon's 84 cells and all 84 of the Lagna's). An open slot is a
dotted `--caution` stroke, `may hold a point` in its title; the other slots are drawn as known. Which slots are open is
the engine's, never the renderer's (SCOPE W14): request **AV6** lists the key `ashtakavarga.prastara.<C>` for each
contributor C with an open slot. Ruling C9 extends AV6 to cells: the engine lists `ashtakavarga.prastara.<P>.<C>.<s>`
exactly where that cell's bindu differs across the day's span (the contributor key stays, as the union). A slot is open
exactly where its cell is listed, in the field's rings and fan, the cell names and the prastāra
(an undetermined mark in a varying cell, the plain digit in a fixed one), and a cell the tradition fixes for the whole
day is never drawn open. A sign's BAV and SAV take the Lagna's point at some hours of the day and not at others, so the
sign-band numerals, the SAV bars and the loupe's counts read `undetermined` in the Varies mark until AV5 gives each
sign's day range (`SAV 23–29` ⟨format⟩, the prototype's form). The BAV row totals and Σ SAV hold at every birth time
(each contributor gives a fixed number of points), so the checks stand. Nothing marks a noon Lagna degree: no Lagna
radial. The working Lagna's sign is marked only with the Varies mark: the shipped AvGrid and prastāra heads already draw
it so (their dotted `lagnaVaries` bar, as the chart form draws that Lagna; SCOPE W8), and that is kept; the field marks
the same sign the same way, the dotted Varies rule on its sign-band cell in place of the radial (S10 aligns the
instrument's mark to AvGrid's).

**Tests.** T-ANG: slot boundaries at multiples of 3°45′ and each mark's mid-angle within 0.01°; triangles within 0.01°
of the transit longitude. T-COUNT: marks per ring = `bav` row total = `expectedTotals.bav`; Σ = SAV total. SAV bar
length 34·SAV/56 ± 0.25 px. T-EQ: every mark ↔ prastāra cell; the mean label = `truncFixed(Σ/12, 1)`, the Inspector's
figure. T-TRAD: the grid and the prastāra at their shipped widths (576 / 516 px) beside the field card at F = 488 and F
= 388 (477 and 377 beside a classic scroll bar); Field reachable by `G` at both widths, in place or as the opened card.
T-AUDIT in Field at F = 600, 488, 477, 388 and 377 where it is drawn in place, with every pin at least half its designed
size at its longitude. T-STATE (unknown time): the open slots are exactly the cells AV6 lists
(`ashtakavarga.prastara.<P>.<C>.<s>`, ruling C9), each a dotted stroke; no sign-band numeral, SAV bar or loupe count is
printed as known; the field's Varies-marked Lagna sign is AvGrid's `lagnaVaries` column; the reference chart's unknown
state (every graha keeps its sign over the day) opens the As slots only, and on Chennai 1980-03-16 the Sun's ring's
Dhanus slot from Candra stays solid (a point all day).

**Accepted deviations (ruling C11).** Each fact stays reachable: (1) Field draws no ring hover chip at 12 o'clock; the
loupe's readout names the hovered ring and its BAV. (2) Under an unknown birth time the sign band's Varies rule may
drop its word where the rule's title and spoken name say `varies with birth time` (the band has no room for
`undetermined` in a cell; the top-right key and the readout say the word). (3) Under an unknown birth time the loupe's
fan may stand down in Graha at 1280, where the readout's word takes the hub, as long as the readout and the spoken
list still give the slots' lords.

---

### T1-06 Sandhi Ladder

**Question.** Within the birth time's tolerance, which facts of this chart could change, at which clock times, and
for how long does each recorded value hold?
**3-second read:** rows of segments against the birth clock; the caution band is ±U; every vertical edge inside it
is a fact that may differ; the bracket at the bottom is the span in which every shown row stays as recorded.

**Placement and size.** The full-height state of the shipped intake Sensitivity strip (`Sensitivity.tsx`,
`model/intakeView.ts`). Opened from the intake sheet's Sensitivity block (`Expand`), the chart header's `Time ±15m`
chip, or ⌘K `Birth-time sensitivity`. It is an **Overview state**: the three slots stay on top, show D1, D9 and the
varga whose Lagna flip is nearest t₀, and draw at the **trial time** while the probe is off t₀; the planet-table area
becomes the ladder card: **1100 × 288 at 1440 × 900 (body 212)**; at 1280 the card is **940 × 242 at 1280 × 800 (body
166)** and **940 × 342 at 1280 × 900 (body 266)**. A body shorter than the 212 stack scrolls (never squeezed): the
bracket row becomes a footer pinned under the last whole visible lane (under the axis row when no lane fits above it,
1280 × 720), over a backing in the card's surface that also hides a lane the fold would cut, and the lanes are snap
points; the footer's key column names what the fold hides, `↓ 3 more rows: Moon, Day` (the groups of the rows under
it; `↓ 3 more rows` where the groups do not fit; its title names every row), and follows the scroll; at the end of the
scroll the footer is at its own place and says nothing of a fold. The pinned bracket row stands (ruling C14): it is
the ladder's reading line (where the birth window stands against the boundaries) and never scrolls out of sight, and
the fold cue names only rows below the fold, never the bracket or the other clocks' row under it. Columns: row keys **200** (group captions at 0, row
keys at 44, right-aligned notes end at 188) · plot **P = 826 at 1440, 666 at 1280** · 40 right margin, out of which a
scrolling body's scrollbar comes (P never shrinks). The slots are not part of the card's `.irow`: they are ChartView
slots (R-A), the app's own charts at its marker minimums (D26); the prototype's Observatory chart.js charts, whose
markers drew below 10 px (the I4 NOTE, closed by ruling R-A), do not carry over.

**Header (one row, the kit card).** Title `Sandhi Ladder` with `सन्धि`; the caption `which facts may differ within
±15 min of 04:52 IST`, by rungs `facts that may differ within ±15 min` and `facts that may differ` (`where each fact
would change` when U = 0), never with an ellipsis; the Daśā fact chip; the **Window** segmented control `±5m ±15m
±30m ±60m ±2h`; the **Flip** stepper (`[` `]`, the kit stepper); `All 16 Lagnas` (`E`, only when the Lagna is
computed); Copy as text. When the header is narrow the caption shortens first, then the Daśā chip takes its short
form (the drift over ±U goes; its title keeps both), then the key hints go (the inspector's Keys list keeps them).
The probe is the card's only time control: the view bar keeps the shipped `Now` and adds no probe buttons. Pin and
`Back to t₀` sit in the inspector's hero with the probe's readout (`Recorded · U ±15 min` at t₀); the inspector's
Pins list names every pin (up to 3) with its offset and clock.

**Geometry (F4 on elapsed time).** x = x₀ + P·(ms + W)/(2W) over [−W, +W], W ∈ {5, 15, 30, 60, 120} min, default the
smallest W > U (±5 when U = 0). The axis is labelled with the **birthplace clock** (`04:22 · 04:37 · 04:52 · 05:07 ·
05:22`, t₀ 600), using the engine's wall readings (`prevWallMs`, `nextWallMs`, `wallMs`; request BT5 for the ticks);
a label whose clock changed (DST) carries its offset, per `SensitivityResult.birthWallMs`. The axis row's key column
reads `Times IST UTC+05:30` at 0 and `Window ±30 min` right-aligned at 188 (`±30 min` where the longest preset's
`Window` form does not fit: one form for every preset).

| y (body 212) | h | Row |
|---|---|---|
| 8 | 18 | **varga resolution bar**: 16 cells in chart varga order, each centred in a 24 px button; `Varga Lagnas` at 0 and `U ±15 min` right-aligned at 188. Stable: solid `--text-2`. Changes within ±U: 1 px `--caution` outline + the count. Below resolution: `--caution-wash` with a dotted `--caution` outline, and `<2U` ("lasts under 2U", astro-core §1.4.3) in the cell only when every below-resolution cell fits it with 4 px to spare (at 1512 and wider; each cell's title always says it). Never the phrase "resolved up to Dk" |
| 29.5 | 10 | key line (centre 34.5): `All 16 Lagnas hold as recorded from −0:17 to +0:24 (min:s)` (left) and the bar's key in its drawn cell textures, right-aligned to x₁ |
| 45 | 18 | axis row: the key column, the clock labels (centre 50), the ticks (58.5–63) |
| 63 | 54 | **LAGNA**: D1, D9, D10 rows (all 16 when expanded to the full canvas) |
| 120 | 54 | **MOON**: rāśi, nakṣatra, pāda; each with its basis tag |
| 177 | 18 | **DAY**: vāra (horā, day/night, bhāva chalit and kāraka assignment join when request BT3 ships) |
| 198 | 14 | stability bracket: `Shown rows hold as recorded from D10 −6:01 to +2:33 D9 · min:s · a range, not a likelihood` |

Rows are 18 px with 3 px between groups. Spare height goes first to the header block (+2 above the key line, +6
above the axis row), then to the row pitch (up to 26 px), then to the group gaps (up to +6): at 1280 × 900 the body is
266 and the pitch 24.

Each fact row: segments of constant value between the engine's flip instants (`changes[].atMs`, `prevMs`, `nextMs`;
beyond ±U from request BT1), fills alternating `--seg-a` / `--seg-b` from the recorded value, edges 1 px
`--chart-frame`, value labels at x = a + 3 (lane grammar); the recorded value's label 600. Flips shared by several
rows (equal within 1 ms) get one 1 px `--text-3` column (the "signature" of a sign or nakṣatra junction) from its
first member's lane to its last's, behind the lanes. The ±U band is a `--caution-wash` field from the tick row through
the last lane with two steps in the lanes: the recorded value's segment the stronger (as recorded), every other value
the plain wash (differs). Its edges are 2 px `--caution` caps on the axis, never full-height lines (a full-height line
is a flip or a junction). t₀ is a 1 px `--text-1` hairline; the **probe** is the only accent mark (the now-pin shape,
`role="slider"`, a 24 px hit width), and a label it crosses is knocked out of it (a mask of that label's glyphs with a
1.5 px halo). Pins are dash 2/2 `--text-2` lines tagged `P1 +4:12` within 8 px of the line, in the axis row, the key line (where
there is one: not beyond the polar limit) or the bracket row, never in the tick row or a lane (the full form, then
`P1`; with no such place clear of other text the tag is not drawn and the inspector's Pins list names the pin); historical
zone alternatives (`time.historicalAlternatives`, e.g. `Bombay time +39:00`) are dash 2/2 `--text-3` lines when
inside ±W, else an edge chip with an arrow. The DAŚĀ fact sits in the title row as a fact chip: `Daśā dates −3.8 d per
+1 min · ∓57 d at ±15 min` (Viṃśottarī, from `seedSensitivity`, measured at the first MD end, said in `title`); the
drift sawtooth waits for request BT4.

**Trial state.** While the probe is off t₀, the card caption, the status bar and the inspector's hero read `Trial
+4:12 · not the recorded time` in `--caution` (the caption by rungs `· not recorded`, then the offset alone); each
slot's r2 reads `Trial` in `--caution` before the trial chart's own caption (Lagna, its lord's house, the Moon's
house), with the offset in its title and in the chart's name; where the line is narrow it drops the Moon's house,
then the lord's, never the Lagna, each rung measured fractionally against the line's box. A slot is re-drawn whenever
any degree text it draws changes (the tokens' degrees in a size class that draws them; the South and East centre line
`Lagna` with its degree), and its house labels speak the trial chart's degrees. Every other view keeps the recorded
time. The trial chart is an engine computation at t₀ + Δ (never persisted).

**Motion.** Probe: SCRUB; the linked slots cross-fade `--dur-fast` when a fact changes. Window preset change: SHIFT
(x rescale) `--dur-shift`. Nothing else moves. Reduced motion: both land in their end state in one frame. The probe
renders one stop per frame: a held arrow key coalesces to the latest stop (scrub p95 within the kit's frame budget).

**Interaction and keys.** `←`/`→` probe ±1 min, `⇧←`/`⇧→` ±10 s, `[`/`]` previous/next flip, `Home` probe to t₀,
`P` pin, `+`/`−` window preset, `E` all 16 varga Lagnas / collapse, `↑`/`↓` the row list (roving; `Enter` selects;
`←`/`→` there move the probe to the midpoint of the neighbouring segment in that row), `esc` back to t₀, then clear
the selection, then close. On the focused probe `↑`/`↓` step ±1 min and `PageUp`/`PageDown` ±10 min. A click in a
lane moves the probe to the pointer and selects the row; a drag scrubs. A collapsed card takes no keys. In a scrolling
body, keyboard focus is always whole above the pinned footer: a row of the facts list (Tab, `↑`/`↓`, `Home`/`End`), the
probe (with at least one whole lane under it; at 1280 × 720 the lanes come up past the axis row) or a bar cell moves
the body to the nearest snap point that shows it whole, never by a raw scroll that the snap would undo. Every focus
ring stops at the footer's top (its box keeps 24 px, I6), so a ring never frames the fold cue or the bracket sentence;
a ring whose lane the user has scrolled under the footer is hidden with that lane, and the next key brings it back.
Pointer focus (grabbing the probe) never scrolls the body.

**Accessibility.** Probe `aria-valuetext="plus 4 minutes 12 seconds, 04:56:12: D9 Lagna Makara, D45 Lagna Tulā; 6
others as recorded"` (the offset and clock, then only the facts that differ). Each row a list, `D9 Navāṃśa Lagna,
±30 min: Tulā, until 04:25:50; Vṛścika, from 04:25:50 to 04:40:14; Dhanus, from 04:40:14 to 04:54:33, as recorded; …`.
Copy as text is the spoken list, line for line (the pins included).

**Companion and linking.** The three slots (D1, D9, and the varga with the nearest flip) at the trial time; the
intake Resolved panel (zone, LMT, alternatives). The slot charts' legend has one home per state: the inspector's
Chart key while the card is open, the Overview's row under the slots while it is collapsed. Collapsed, the card is a
control (its title, Expand and Copy as text) at the view bar's right end when it fits 24 px clear of the section tabs
(the section keycaps go first; each tab's title keeps its digit), else the canvas's last row; the planet table
returns.

**Rule line.** `Values hold on [start, end) · a clock time names the second a change falls in, an offset truncates
toward t₀ · flips from the oracle (BT1) · astro-core §1.4.3, §1.4.7–1.4.8` + `U recorded ±15 min` `[basis: chart]`
`[Lahiri]` `[sunrise: Hindu geometric]`, and in the prototype only `[oracle · BT1]`. Its fit ladder is the kit's
(ruling C72): it folds the checks behind the first (`Segments tile ±30 min ✓ · 5 more ✓`), then to their count,
shortens the tags, moves them to the title, moves the source to the title, then shortens the wording, never an
ellipsis. Checks: segments tile [−W, W), every flip read on the birthplace clock with its §1.4.7 label, U equals the
intake's confidence, slot 3 at a listed flip, generator cross-checks.

**Data.** Exists: `ChartResult.sensitivity` (`uncertaintySec`, `uncertaintySource`, `birthWallMs`, `lagnaComputed`,
`facts[]`: `fact`, `varga`, `value`, `prevMs`, `nextMs`, `prevWallMs`, `nextWallMs`, `horizonMs`, `status`,
`changes`), `time.historicalAlternatives`, `time.meanTime`, `dashas.*.seedSensitivity`, `unknownTime` (window,
`dashaCandidates`, `unavailable`). Requests: **BT1** `sensitivityWindow`, **BT2** D60 part names, **BT3** new fact
kinds, **BT4** `dashaShift`, **BT5** `wallAt` (§5).

**States.**
- *Exact time* (U = 0, the intake confidence `exact`): no caution band; the caption reads `where each fact would
  change`; the window defaults to ±5 min.
- *Polar* (`lagnaComputed = false`): no resolution bar and no key line; one LAGNA row says `Lagna stability windows are
  not computed this close to the pole: the Lagna can move backwards or jump`; slot 3 is the Candra lagna (no varga Lagna
  flip exists to pick); with no sunrise, the vāra row says `no sunrise at this place`; the bracket's
  scope is `Moon rows`; the Flip stepper is `aria-disabled` (its title says why) when no flip is listed in any
  window. No `E`.
- *Unknown time* (`timeKnown = false`, no `SensitivityResult`): no probe and no trial time. The card shows the facts
  of the birth's civil day from the engine's `unknownTime` window on the birthplace clock, in four groups: **Lagna**
  (one lane: `undetermined: the birth time is unknown`); **Moon** (rāśi, nakṣatra and pāda: the pāda is undetermined
  for the chart yet known at each clock time, a day row as the nakṣatra is); **Daśā** (the Viṃśottarī, Yoginī and
  Aṣṭottarī seeds as segments; the Cara seed's lane says `not computed: its seed is the Lagna, undetermined`); **Day**
  (the vāra, a day row turning at the day's sunrise). One junction column where rows change together. The companions
  are the Candra lagna chart and the graha table (the Moon's day path in §1.1 item 8's form: `Cn 16°28′` ⟨format⟩ and
  `Cn 28°23′` ⟨format⟩ joined by the shared SVG arrow, `to` in the spoken list and Copy as text, U+2192 only in a
  `title`); nothing draws a noon Lagna, and the chart and the table print and speak every graha's longitude as its day
  range (its house label and spoken list: `Moon 16 degrees 28 minutes to 28 degrees 23 minutes during the birth day`),
  never by its noon degree, and draw no single degree for a graha that moves 1′ or more over the day: the Sun, Budha
  and Śukra as much as the undetermined Moon (§1.1 item 8, ruling R-K). The chart yields height to the ladder down to
  the table's height and never below 216 (size class S); a body still shorter than the stack scrolls with snap points
  on each row's top and a 14 px footer band in the card's surface at the visible bottom over any row the fold would
  cut, whose key column names the rows under the fold (`↓ 3 more rows: Daśā, Day`, its title every row) until the end
  of the scroll. The shipped chip still opens the unknown-time view (S4); this card is its day ladder.
- More than a cap: a bar cell whose ±U list is capped (`changes = null`) counts `>16`; a row whose window holds more
  flips than BT1's cap says `more than 64 changes within ±120 min` past them and `not listed` before them, until BT1
  ships.
- *Bare* (`?bare=1`, the T-COMP blind read): no key line, no captions; the bracket keeps its figures (`D10 −6:01 to
  +2:33 D9`) without the sentence.

**Tests.** T-TIME: every edge at its engine instant (1 ms grid) within 1 s of x⁻¹ (the unknown day ladder's edges
through its own `day` frame). T-COUNT: segments per row = changes + 1 inside ±W; resolution-bar statuses = engine
statuses. T-EQ: the slots at the probe show the values the rows show at the probe. T-STATE: under an unknown time
nothing draws or says a noon Lagna, pāda or graha degree (the Candra lagna chart's labels and spoken list included);
every graha's drawn, printed and spoken range equals the engine's day arc and the graha table's row (§1.14 T-STATE,
R-K). T-A11Y (scrolling body): the page audit walks the
keyboard at every body height that scrolls, from 38 px up to one px under the stack (the gate loads 900 px, where
nothing scrolls). The walk goes down the facts list and back, then `End`, `Home`, the probe, a bar cell and the first
row again. Every step must rest at a snap point, with the focused lane whole above the footer and its ring off the
footer row. A live keyboard move is read back two frames later: the body must still rest where it was sent, and the
ring must lie between the top edge and the footer.

---

### T1-07 Kāraka Ladder

**Question.** How far apart are the grahas that decide the Cara kārakas, and could the Ātmakāraka (or any rank) swap
within the birth-time tolerance?
**3-second read:** the ticks descend as a staircase from AK (furthest advanced in its sign) down; a short step
between two rows is a fragile rank, and a caution band crossing the next tick means the rank may swap.

**Placement and size.** Jaimini view: a full-width instrument card directly under the view's first row, below the
Cara kāraka table, which keeps its width and content (I1); the ladder repeats the table's Kāraka, Graha and Advanced
columns (T-EQ holds them equal), so it reads alone. Card 376 high (body 300). Columns of the body, width W: Kāraka
**64** · Graha **96** · Advanced **92** (the engine's advancement, `20°51′35″`) · 16 · plot **P = W − 340: 717 at
1440 (23.9 px/°), 557 at 1280 (18.6 px/°)** · Margin **72** (IN-karaka §1; ruling R-E).

**Geometry (F6).** Header 28; rows of 28 in `karakas.assignments` order (AK first; 8 rows, or 7 with `MK/PK` under
the 7-kāraka scheme); the kārakāṃśa row 28; axis 20 (0°…30°, labels every 5°, 1° ticks 3 px `--line-faint`).
- Tick: 2 × 16 px `--text-1` at x = x₀ + P·advancement/30° (the engine's `advancement`).
- Rāhu: its tick at 30° − d (the engine's value); an open circle r 2.5 at its actual degree d, joined by a dash 2/2
  `--chart-line` construction line, so the reversal is visible. Ketu has no row (not a Cara kāraka).
- Margin: at each row boundary a 1 px `--text-3` line from x_{i+1} to x_i, and in the Margin column the margin alone,
  `1°16′` (truncated, the difference of two engine values; the prototype's cell read `Δ 1°16′`); a margin under 1′ is
  written to the second, one under 1″ `under 1″`, never `0°00′` ⟨format⟩. The column head is `Margin`, not `Δ`: the
  bundled faces have no U+0394. An exact tie draws both ticks at one x, the Margin column says `tie`, and the engine's
  `KARAKA_TIE` warning is linked.
- Uncertainty: a `--caution-wash` band per row over the advancement range within ±U (request JA2); when the engine says
  a rank can swap within ±U (request JA1), the Margin cell reads `may swap within ±15m` in `--caution`.
- Kārakāṃśa row: `Kārakāṃśa · AK Sa → D9 Cp Makara` from `karakamsha.candidates` (the reference chart's; the arrow
  drawn as the shared SVG arrow, SCOPE W3); on a tie every candidate.
- A vacant kāraka (`planet = null`): `vacant · use sthira kāraka`; the narrow form writes `vacant` alone, its row
  name saying the rest.

**Derive (fold replay, `D`).** Five steps, `--dur-explain` each: (1) a 0–360° strip with each graha at its
longitude; (2) the strip folds into 12 rows of 30°; (3) the rows collapse onto one 0–30° ruler; (4) Rāhu reflects to
30° − d; (5) the ticks sort into rank rows. Reduced motion: discrete steps.

**Colour.** Ink; AK row key bold; focus row `--accent-wash`; caution only for ±U.

**Motion.** Scheme change (7 ⇄ 8): rows re-sort with SHIFT; no other motion besides Derive.

**Interaction and keys.** One Tab stop; the ladder's rows rove (`↑`/`↓`/`Home`/`End`), and Enter or Space sets the
graha focus shared with the tab, or clears it (IN-karaka §5); `D` / `⇧D` derive.

**Accessibility.** The ladder's own rows are the structure, each a roving hit target with its own name (IN-karaka §5):
the kāraka, the graha, the advancement and the margin to the next row (the prototype's `advancement 20°51′, margin to
next 1°16′`), in words and in Latin letters; a row whose holder is undetermined names no graha.

**Companion and linking.** It stands under the companion and repeats its rows: the same order, holders and
advancement text (T-EQ). One treatment of a role on every surface (W16, W17): under an unknown time the table's Graha
cell and the Kārakāṃśa card state a role as the ladder does, `undetermined` where the ladder's Graha column is, each
advancement `undetermined`. Graha focus is shared with the whole tab.

**Rule line.** `Rank by degrees advanced in sign · Rāhu counted 30° − d · Ketu excluded · Bṛhat Parāśara Horā Śāstra
32.3–8` (the published rule: degrees, then minutes, then seconds; Rāhu counted from 30°) + the scheme tag in the
companion's wording (`8 kārakas`, `7 kārakas, no PiK`, `7 kārakas, MK/PK`), the shared Unverified badge under a
seven-kāraka scheme (W6), its title the reason in words, and the kārakāṃśa rule in words (`kārakāṃśa: Narasimha Rao`).
No engine identifier (`karakas.scheme`, `karakamsha.ruleId`) is printed (plan-redesign §3.1). Checks: `ranks follow
advancement ✓ · ties flagged ✓`.

**Data.** Exists: `karakas` (`scheme`, `assignments[]`: `karaka`, `planet`, `advancement`; `byPlanet`,
`karakamsha`: `candidates`, `ambiguous`, `ruleId`), `KARAKA_TIE`, `bodies[p].lon`; under an unknown time the
engine's `karakas` key (unknown-time spec: listed where a participant's sign, a pair's order or the kārakāṃśa can
change over the day). Requests: **JA1** `karakaOrderStability`, **JA2** `advancementRange`, **JA3** scheme
alternates, **JA4** `karakaDay` (unknown birth time: over `unknownTime.window`, each rank's holders in turn with their
UT stretches, each graha's advancement range for the day, Rāhu's as 30° − d, and each AK's kārakāṃśa over its
stretch).

**States.** Unknown birth time (§1.1 item 8): the rows stay the kārakas in the scheme's order, each that rank over
the birth day from **JA4**: its holders in turn (one graha all day, or `Sa → Mo` ⟨format⟩, the shared SVG arrow
between holders in visible text and `then` in the spoken list and Copy as text (`AK: Sa until 08:51:33, then Mo`),
U+2192 only in a `title`: SCOPE W3, §1.1 item 8), its advancement as the day's range (one caution wash per connected
stretch of the union of the rank's holders' ranges, gaps under 1 px merged), and the local times it changes hands; the
kārakāṃśa as its groups (each AK in turn and its navāṃśa signs), each fact that varies marked on its own (W14). Until
JA4 ships: where the engine's `karakas` key is not listed, every rank keeps one holder all day and the kārakāṃśa holds,
so the rows and the strip name them as known, with no tick and each advancement `undetermined` in the Varies mark; a
role reads `undetermined` where the engine lists `karakas.<role>`, or `karakas` alone with no item key, and the
kārakāṃśa where `karakas`, `karakas.karakamsha` or `karakas.AK` is listed (R-K). No advancement, longitude, distance
from the Sun or motion is printed or spoken at the noon working instant (the companion table and the inspector
included). Show how needs a birth time.

**Tests.** T-ANG: tick x within 0.01° × P/30 px of the engine advancement. T-COUNT: rows = the table's rows (one per
tie holder, and the vacant role: the PiK row under `sevenNoPitri`, the role after a tie). T-EQ: row order, each role's
holders and advancement text = table. Golden: the instant JD 2416075.28631 (verdict I13) shows the tie or near-tie
exactly as the engine flags it. T-STATE (unknown time): with JA4, each rank's holders and change times = JA4's, one
caution wash per connected stretch of the union of the rank's holders' ranges (gaps under 1 px merged); a stretch under
6 px a bracket, under 2.5 px one cap; before JA4, a holder shown only where its role is not read `undetermined`
by the States rule, and no tick or advancement figure at all; no text U+2192 outside a `title` (W3).

---

### T1-08 Bhāveśa Web

**Question.** Where does the lord of each bhāva sit, which bhāvas feed which, where do the chains of lordship end,
and which lords fall 6/8/12 from their own house?
**3-second read:** twelve nodes in counting order with one arrow out of each (to the bhāva its lord occupies);
arrows converge on the bhāvas that hold the chart's lords; loops are lords at home; paired arrows are exchanges.

**Placement and size.** Overview: slot 2's varga picker gains `Bhāveśa` (display setting
`display.ui.overviewSlot2: VargaKey | 'moon' | 'bhavesha'`, A8). Slot 1 is always the D1 chart, the companion. It
draws at the slot's chart size: **s = 324 at 1440, s = 270 at 1280**, inside the standard chart card (title
`Bhāveśa भावेश`, caption line = the terminal readout). The frame `from Lagna · whole sign` is the name's title and the
corner key's frame line, not words at r1's right: at 1280 the chip row and Copy as text leave no room there
(IN-bhavesha §1). The picker's chip row never runs past its card: where it would, the last varga chips that are not
checked fold into ⌄, one at a time, measured before paint (at 1280 `D60` goes); ⌄ lists every varga already, so
nothing becomes unreachable; the checked chip and `Bhāveśa`, which ⌄ does not list, never fold, and the name is never
shrunk.

**Geometry (F3; centre (s/2, s/2)).**
- Node ring radius ρ = 0.32 s (103.7 at 324, 86.4 at 270); node k (1…12) at `countTheta(k)` (house 1 at 12
  o'clock, anticlockwise beside a North or East Indian chart and clockwise beside a South Indian one, I2). Node: circle r ν = 11 (324) / 9.5 (270), 1 px
  `--chart-frame`, `--chart-fill`; house numeral 600 10.5 / 10 px.
- Occupants: the grahas in house k (whole sign) as abbreviations 600 10 px outside the node along its radial
  direction, packed by the chart packer (`pack`) in a region from r ρ + ν + 4 to the slot edge (43 px at 324, 35 px at
  270), wrapping into lines as the chart does; `verify()` must report 0 overflow chips at both sizes, all three
  styles' settings and both themes. A block reads with its own node: every other node's rim, numeral, count tag and
  class word stands further from it than its own rim does (by 1 px, and at least 4 px), up to 9 px off the rim,
  beyond which a leader ending 2 px short of the rim ties it to its node (IN-bhavesha §2).
- Thread for house X: from node X to node f(X) (the house its lord occupies, from request OV1), a quadratic Bézier
  with control point Q = M + κ·(C − M) (M the chord midpoint, C the centre), κ = 0.55 when the houses are 4–8 apart,
  0.25 when 1–3 apart; it starts on node X's circle and its arrowhead's tip touches node f(X)'s circle. Stroke
  1 px `--text-3` (5.97 / 5.95:1 on `--chart-fill`), arrowhead filled `--text-3`. Arrowheads go by stroke weight
  in every state (R12): 5 × 3 on a 1 px thread, 6 × 4 at 1.5 px, 6.5 × 4.5 at 2 px, a loop's head too, and never
  smaller than the base thread's own.
- Own house (f(X) = X): a loop of radius 7 px outside the node, with its arrowhead.
- Exchange (X → Y and Y → X, a parivartana item from `yogas`): the two threads are offset ±3.5 px from the chord, drawn
  1.5 px `--text-1`, with the class word (`Mahā`, `Khala`, `Dainya`, from the item's `id`) at the midpoint on a
  knock-out chip. The class is PD 6.32's, from the two exchanged bhāvas (yogas §3.16; `[VERIFIED PD 6.32]`, yogas §11
  Q24, ruling C91): the verse's counts fit only the pair reading, so the grahas' other lordships do not count. The
  chip's title names the class's basis and the other lordships not considered; where a class word is drawn the rule line
  gains `· an exchange classed by its two bhāvas`, and the chip's and the readout's titles read `Class from the two
  exchanged bhāvas (PD 6.32)`. At 270 a chip with no clear place is left out, never drawn over a node, and the readout
  and the spoken list name the exchange with its class (IN-bhavesha §3).
- Count tag: when f(X) is the 6th, 8th or 12th counted from X (engine `countFromHouse`), a 14 × 12 outlined tag (1 px
  `--text-2`) at the thread's t = 0.7 with the numeral 600 10 px (I4; the tag grows to 16 × 14).

**Readout** (caption line): the terminal structure of the lordship map from request OV2; for the reference chart
(Karka Lagna): `Ends: 1 ⟲ · 2 ⟲ · 11 of 12 bhāvas lead to 2`. Each terminal is a mini node drawn as the web draws it,
its numeral said to a screen reader. During a follow the readout is the follow's: the chain so far as mini nodes
joined by the drawn arrow and, once the chain has reached its end, `ends:` and its terminal, a lord at home with
`lord at home`, said once (the end's mini node is said as its numeral alone there): `Follow:`, the mini nodes 1, 10
and 2 ⟲ joined by drawn arrows, then `· ends: 2 ⟲ lord at home` ⟨format⟩ (IN-bhavesha §4).

**Chalit** (`Rāśi · Chalit` segmented in r1, only when the engine supplies OV3): threads whose target changes under
the chalit convention draw the rāśi thread dotted (conditional) and the chalit thread solid.

**Colour.** Ink. Focused node: 2 px `--accent` ring and its outgoing thread 2 px `--accent` (R12); threads arriving at
it 1 px `--text-1`; everything else unchanged (no dimming of the web, so its shape stays readable). In the corner key
(R12), two key items that share a baseline keep at least 20 px apart (more than twice the swatch-to-words gap), so a
word never reads as the next item's.

**Corner key** (IN-bhavesha §3). The thread line takes the first of four wordings that fits: `to where its lord sits`,
`to where its lord is`, `where its lord is`, `to its lord`. Every form keeps `its`, and none names the bhāva the lord
rules (`to its lord’s bhāva` could be read so). The tag line reads `lord sits 6th / 8th / 12th from its bhāva`, then
`lord 6th / 8th / 12th from its bhāva`. The frame's lines follow the key's: `from Lagna · whole sign`, or the two
lines `from Lagna` and `whole sign`; a wording is one statement, so its lines stand together and are never split across
corners. Under the Moon's reference or at a polar place the frame outranks the key's lines, which follow where they have
room. A frame line on a key line's row stands `FRAME_ROW_GAP` (40 px) or more from it, beside it at `KEY_ROW_GAP` only
where no place apart is left, and in the key's corner at `KEY_ROW_GAP` from its lines only as a last resort (IN-bhavesha
§3). The frame in words (the spoken list's first line, Copy as text) under the Moon's reference ends with
the occupants' order and its basis, `Occupants are listed in graha order, as the birth time is unknown.` (ruling C80),
and speaks no degree.

**Motion.** Follow (`F`): a 3 px accent dot travels from the focused node along its thread to f(X), one hop per press
(DERIVE, `--dur-explain` with `--ease-standard`; R12: no other easing); the travelled threads stay accent; at a terminal cycle the readout announces it. Focus
change: REVEAL. No other motion.

**Interaction and keys.** One Tab stop; arrows move house by house (`display.a11y.chartArrowMode`), Enter sets the
bhāva focus object, `F` follows, `esc` ends the follow, then clears the focus. Follow starts at the focused bhāva;
with a graha selected and no bhāva focus it starts at that graha's bhāva (OV1, counted from the web's reference); with
nothing selected, at bhāva 1. A selection made during a follow (a node clicked here, a bhāva or a graha selected in a
companion) ends it: a running hop is cancelled, the web draws that focus, and the next `F` starts from it
(IN-bhavesha §5).

**Accessibility.** `aria-roledescription="lords' web"`; label `Bhāveśa of the D1 from Lagna; chains end at house 1 and
house 2 (lords in their own house)` (under an unknown birth time `Bhāveśa from the Candra lagna (the Lagna
undetermined); …` ⟨format⟩); spoken list of 12: `House 7, lord Saturn in house 5, 11th from 7`.

**Companion and linking.** The D1 chart in slot 1 and the bhāva inspector (Lord, Occupants). Node focus = bhāva focus:
the D1 chart fills bhāva X (`--accent-wash-2`) and the inspector opens Bhāva X. Hovering a thread highlights the lord
in the planet table.

**Rule line** (the slot's r2 line, DESIGN §5 Chart card):
`f(X) = bhāva of X's lord · whole sign · counted inclusively · nodes: no lordship` (and, where a class word is drawn,
`· an exchange classed by its two bhāvas`), short form `f(X) = where X’s lord is`, + the source from OV1;
no tags (the frame is the corner key's; the nodes' convention is the rule's last clause). Checks: `12 threads ✓ ·
exchanges = engine ✓`.

**Data.** Exists: `houses`, `bodies`, `yogas.yogas[]` (`parivartana.*` items with `participants`). Requests: **OV1**
`bhaveshaTable`, **OV2** `lordshipCycles`, **OV3** chalit convention (§5). Occupants within a bhāva are in the companion
chart's order: by degree with the time known, and in graha order under an unknown time (ruling C80).

**States** (ruling R-N: the page is right per the engine and the oracle; this replaces the earlier "the S1 banner
replaces the web", R19 applied subject to the gates).
- *Unknown time, every sign held* (no `bodies.<P>.sign` indeterminate key and a single `unknownTime.moonSigns`
  entry): the web counts from the Candra lagna (OV1 and OV2 with the Moon as reference). The frame reads `from Candra
  lagna · Lagna undetermined`. An exchange is drawn without its class word (the class reads the Lagna-counted
  houses). Occupants are in graha order, as the Candra lagna chart lists them under an unknown time, each block titled
  `graha order: birth time unknown` (ruling C80); the order is a listing, and no degree is printed or
  spoken for a graha that moves over the day (§1.1 item 8). A combust C the engine leaves undetermined is drawn and
  said `combust at local noon`, the working instant's flag, in the shared Varies mark in the port (SCOPE W16). Nothing
  claims an order kept or a combustion span over the day: the engine gives neither.
- *Unknown time, a sign changes during the day*: the S1 unknown-time banner text replaces the web (R19), with a
  second line that names why, by the engine's own rule (no table while any of the nine grahas changes sign during the
  day, IR-OV §4.1): every graha whose `bodies.<P>.sign` is in `indeterminate`, the Moon first, with its signs over the
  day from `unknownTime.moonSigns` or `unknownTime.arcs.<P>` (formatting only). The Moon: `No lordship web: the Moon
  changes sign during the day (Aq until 20:04, Pi after), so neither the Lagna nor the Candra lagna holds.` ⟨format⟩;
  another lord: `the Sun changes sign during the day (Ta to Ge), so the bhāva its lordship reaches is not one fact`
  ⟨format⟩; a node, which lords nothing: `so the bhāva it occupies is not one fact`; parts joined by `; `. Where only
  another graha changes sign, the line does not say the Candra lagna fails. The two lines stand in the DESIGN empty
  state (the sunken `.empty-well` with its ring and clock icon), centred in the body box the web would fill; the
  spoken list is the two lines (IN-bhavesha §9).
- *Polar*: the web counts from the engine's D1 Lagna, as the D1 beside it does, with a `polar Lagna` tag in the words
  of the engine warning `SENSITIVITY_LAGNA_POLAR`.
- *Inspector, unknown time*: Latitude prints its day range from `unknownTime.arcs.<P>.latLo` to `latHi` (unknown-time
  UT-8, ruling W14), each end in the Latitude format, joined by `to`, in the Varies mark; one value where both ends
  print alike at the shown precision (D24). Motion reads `undetermined` in the Varies mark (the engine gives no day
  range for `speedLon`, §5), with a direction word (`direct`, `retrograde`) only where `unknownTime.arcs.<P>.stations`
  is empty, so the direction holds all day; where the graha stations in the day it names the station times instead
  (`station at 14:20` ⟨format⟩, the Inspector's `ArcRange` aside), never a direction. A node's Latitude (0,
  astro-core §2.7) and, with mean nodes, a node's Motion are printed as with the time known (the mean nodes' motion
  holds all day: ruling C15, one rule in `planetFacts.cellVaries` for the Grahas table, the Inspector and the Gati
  table). *Every state*: a node's
  Latitude reads `a node: on the ecliptic`, never north or south of it.

**Tests.** T-ANG: node centres exactly at `countTheta(k)` (≤ 0.01°). T-COUNT: 12 threads (loops included); exchange
pairs = engine items; count tags = engine. T-EQ: occupants = D1 chart's bhāva contents. T-AUDIT at s = 324 and 270:
no thread crosses a label or a node numeral (`labelStrokes`), 0 overflow chips. T-STATE (inspector, unknown time):
Latitude = the arc's `latLo` and `latHi` as printed (one value where they print alike), never the noon latitude;
Motion `undetermined` with a direction word exactly where `stations` is empty and the station times exactly where it
is not, never the noon speed; a node's Latitude and mean-node Motion as with the time known.

---

### T1-09 Yoga Figures

**Question.** For the yoga selected, which grahas and bhāvas make it, which condition passes or fails, and what
would cancel it?
**3-second read:** on the chart you already know, the participants are ringed, the bhāvas the rule counts are lit,
and each condition is a badge in place: solid when it passes, crossed when it fails.

**Placement and size.** Yogas view (digit 6, created by S2), two columns, the row the workspace's content height:
(1) the yoga list (S2: present first, then absent; `presentCount` header; `minor`, `undetermined` tags; 320 px, 280 in
the compact tier); (2) the clause table (S2's conditions card: conditions grouped, cancellations, flags, source), which
keeps its designed width. Three equal columns would cut that card to about 360 px, which I1 forbids, so the figure is
column 2's card, picked by a segment in the view bar, at every size of the wide and compact tiers: the radio group
`Yoga detail` (`Conditions`, `Yoga Figures`) stands in the view bar before the `Yogas view` segment (A8) and picks
column 2's card, `Conditions` by default (I1) and the choice kept per chart tab; `Yoga Figures` shows the figure card
alone in the column, a chart card in the user's chart style with the caption column beside the chart. The chart's edge s
comes from the row's measured height and column 2's width, never under the floor 395 nor over the ceiling 599 (the last
edge of size class L): s = 522 at 1440 × 900 with the Varga-Lagna banner, 402 at 1280 × 800; where a row is too short
for the floor, column 2 scrolls, never the workspace. Collapsing the card (I1) leaves its title row above the conditions
card, which takes the column back. In the stacked tier (≤ 860 px) the list, the conditions card and the figure card
stand in that order (I1), with no segment. The measured figures are IN-yoga §1's (ruling R-E).
**Prerequisite:** requests YO1–YO3; until they ship, the list and the conditions card ship (S2) and the figure card
shows the plain D1 chart with the participants ringed only (participants already exist), nothing else.

**Figure** (an overlay layer of the chart scene, packed by the same packer, audited by the same `verify()`):
- Participants (`YogaResultItem.participants`): the chart's `sel` flag (1.5 px accent ring); every other token gets
  `dim`. Two rings in a crowded cell need RING_GROUND (8 px) of ink between them, plus the ink's overhang, so the
  figure packs its chart in its own ring room and draws no degrees; the floor 395 is the least edge at which the
  eight-graha Delhi 1962 chart keeps every ring clean under Devanagari labels on their measured ink (IN-yoga §1, §2).
- Bhāvas a passing clause refers to (YO1 `refs.houses`): `--accent-wash-2` fill (the focus-bhāva fill).
- Clause badges: one packed token of kind `badge` per clause with a count or a role (`4 from Mo`, `lord of 9`,
  `own sign`, and for an absent set a badge naming it, `no tārāgraha`, never `empty`), 500 10 px, in the referenced
  bhāva. Pass: 1 px `--text-1` outline. Fail: 1 px `--chart-line`
  outline, `--text-3` text, `×` prefix. Undetermined (birth time unknown, `applicable = 'undetermined'`): dotted
  `--caution` outline. A badge stands by the graha it is about. A badge with no graha of its own (a lord's ruled
  bhāva, a count's bhāva) stands by the bhāva's own number, never nearer a graha its clause does not name (that
  graha's token or any badge drawn as its). Where no such place is left, the clause is listed under the chart in
  words, beside its bhāva's number.
- Cancellation (shown while the cancellation is selected): the bhāvas it refers to get `--hatch` (veto). It is selected
  in the figure's own legend (ruling C13, Interaction): Enter on its legend row hatches it, Esc clears.
- Per-family templates (YO2): Mahāpuruṣa (graha ringed, kendras from the reference lit, the chart's dignity arrow);
  Gajakesari (Mo and Ju ringed, one badge per clause with a count or a role: one, `n from Mo` in Ju's bhāva, under
  `moon-kendra`; seven under `bphs-36.3`, the counts from the Lagna and from the Moon and the roles `conjunct`,
  `aspect`, `dignity` twice and `combust`); Rāja and Dhana (the lords ringed, their qualifying lordships lit, badges
  `lord of n`); Parivartana (both lords ringed, badge `⇄` in both bhāvas); Nīcabhaṅga (the debilitated graha ringed,
  each cancelling condition's graha with a numbered badge matching the clause row); Kemadruma (Mo ringed, the bhāvas of
  its passing clauses lit, under `bphs-37.11` also the Moon's bhāva and the four kendras from the Lagna, so {1, 4, 5, 6,
  7, 10} on YO-P-R08; a badge naming the absent set); Śakaṭa (Mo and Ju ringed, badge `n from Ju`); Budhāditya (Su and
  Me ringed).

**Clause table** (column 2, `Conditions`): source line `<source.text> · <source.ref>`; rows per condition: group letter (OR within
a group, AND across groups, said in the header), the fact in words (YO3), the value, and `passes` / `fails` as a word
with a ✓ or × glyph (never colour alone); cancellations listed separately, never folded into presence; flags as tags
(`[unverified: dhana pair table]`).

**Colour.** Accent only for the selected yoga's participants (it is the selection); caution only for undetermined;
hatch only for veto.

**Motion.** Yoga change: the overlay's rings REVEAL (§1.6: `--dur-fast` in, `--dur-quick` out, opacity only); the
dimming switches at the change (the chart does not move). `Show how` (`D`):
DERIVE clause by clause in group order, each clause's marks revealed with `--dur-explain`. Total for a
change ≤ 400 ms.

**Interaction and keys.** The Tab order is the view bar's `Yoga detail` segment, then `Yogas view`, then the list, a
listbox (`↑`/`↓` moves the yoga; the figure follows), then column 2's card: under `Yoga Figures`, the figure (one stop,
the chart's own roving house targets, IN-yoga §5), or, under `Conditions`, the clause table. Clause isolation (2A-3;
ruling C13): the figure card's caption column lists the clauses and the cancellations as the figure's legend, so a
clause and its marks are on screen together and no segment switch hides the conditions; Enter on a legend row isolates
that clause's marks (or hatches that cancellation), and Esc clears the isolation. The `Conditions` card stays the text
form. `D` derive (2A-3); while nothing is isolated, `esc` is the chart's and the shell's.

**Accessibility.** The chart's spoken list gains the figure, and the card's spoken list says it with its clauses:
`Figure: Gajakesari, present.` and its one clause, `Jupiter in a kendra from the Moon: passes. Jupiter in house 10 from
the Moon.`, under the `moon-kendra` rule (reference chart: Moon in Karka, Jupiter in Meṣa). Under the default
`bphs-36.3` Gajakesari is absent on that chart and the card's list speaks only its failing clauses, `A benefic with
Jupiter: fails. No benefic with Jupiter.` and `A benefic aspecting Jupiter: fails. No benefic aspecting Jupiter.`
(IR-YO §4.2, §7.3). The clause table is the full text.

**Companion and linking.** The list and the conditions card are the traditional presentation. Selecting a
participant in the figure selects the graha everywhere; selecting a yoga does not change the focus object.

**Rule line.** `Rule · <instance> · <source>` (the instance in the list's and the caption's words, the source in its
short form, `BPHS 36.3–4`) + `[<the Settings option's words>]` only for an item whose rule a setting chooses
(Gajakesari, Kemadruma), set as the kit sets a variant tag: `[rule in force]` where those words are the line's source,
`[rule in force (<their other words>)]` where they begin with it, e.g. `[rule in force (from the Moon only)]` (rulings
C89, C108) + `[disputed]` when a yogas §11 DISPUTED decision shapes the rule (the reading in force and the other
readings, with their sources, in the tag's title; never dropped by the fit ladder). No engine id (the rule variant's,
the catalogue's) is printed (plan-redesign §3.1), and no catalogue tag; an unverified instance carries the shared
Unverified badge beside its name in the caption (W6), not a tag (IN-yoga §3). Checks: `ringed = engine ✓ · every clause
drawn ✓ · disputes named ✓`.

**Data.** Exists: `yogas` (`catalog`, `presentCount`, `yogas[]`: `key`, `id`, `ruleVariant`, `present`,
`applicable`, `applicabilityReason`, `minor`, `participants`, `conditions[]` {`id`, `group`, `factKey`, `value`,
`pass`}, `cancellations[]`, `modifiers`, `source`, `flags`). Requests: **YO1** structured condition refs, **YO2**
figure template id, **YO3** condition labels (§5).

**Tests.** Ringed tokens = participants; lit bhāvas = ∪ refs of passing clauses; badges = clauses with a count or
role; clause table = engine conditions; `verify()` clean in North, South and East at the edges the placement gives at
1440 × 900 and 1280 × 800 and at the floor and the ceiling, both themes.

---

### T1-10 Sūryāntara Dial

**Question.** How far is each graha from the Sun, and where in its own cycle with the Sun is it: near combustion,
near its retrograde, on the near or far side?
**3-second read:** the Sun is at the top; each graha sits on its own track at its true angular distance from the Sun;
the heavy arc at the top of each track is its combustion zone, the dashed arc its retrograde stretch, so the planet
table's C and R letters become one picture: combustion lies by the Sun, retrograde opposite it (or, for Budha and
Śukra, on the near side between the Sun and the Earth).

**Placement and size.** Strength view, third segment `Gati` (A8: `Ṣaḍbala · Aṣṭakavarga · Gati`). Left card
**634 × 683 at 1440** (dial box **B = 600**), **554 × 683 at 1280** (B = 520, radii × B/600, text unscaled). Right
column (456 / 376 px): the motion table, a traditional table from the planet table's columns: Graha 64 · From Sun 88
(signed; the reference chart's Moon `−16°45′`, west of the Sun) · Motion / day 96 (dropped at 1280: the inspector
states it) · State 64 (`C`, `R`) · Orb 64 · Ceṣṭā 72 (virūpas). A radiogroup `Birth · Transit` in the title row
(default Birth; Transit shows the time bar's instant, and the dial has no time control of its own, I5).

**Geometry (F2; centre (300, 300) at B = 600).** e = signedDiff(λ, λ☉), east (+) is anticlockwise under the North and
East Indian styles and clockwise under the South Indian (I2); the caption says `+ east of the Sun (evening) · − west (morning)`.

| Ring | r | Content |
|---|---|---|
| Elongation bezel | 262–270 | ticks every 10° (30° ticks 258–270), 1 px `--chart-line`; numerals `0°`, `±30°` … `180°` 10 px at r 282 |
| Śani | 244 | track circle 1 px `--chart-line` |
| Guru | 222 | track |
| Maṅgala | 200 | track |
| Sūrya | 178 | the ☉ glyph (r 7) at the top only |
| Śukra far / near | 156 / 140 | two lanes spanning [−GE, +GE] through the top, joined at the greatest-elongation ends by 1 px radial connectors |
| Budha far / near | 118 / 102 | as Śukra |
| Candra | 76 | track |

Per track, for the graha's current synodic cycle (from request SU1): the **asta** arc (where the engine's combustion
test holds; orb per motion, SU3) as a 3 px `--text-2` stroke; the **vakra** arc (between the two stations' e) dash 4/3
`--text-1`; the rest of the track 1 px `--chart-line`. Rāhu and Ketu have no track (caption: `nodes: no elongation
cycle`). When `combustion.measure = 'kalamsha'`, the asta arc is not drawn and the caption says `orb measured in
kālāṃśa, not drawn in longitude`; the C state still comes from the engine.

Dots: each graha at its e on its lane (Budha and Śukra on the leg the engine reports, SU1, or where SU1 refuses on
the leg sense SU2 reports; States): r 4 `--text-1`; the
abbreviation beside it on a knock-out chip, packed along the track; `C` and `R` superscripts in the chart's `mk` style
from the engine (`combustion.combust`, the retrograde flag).

**Label placement, in order of precedence** (settles the prototype's open question of which rule gives way; ruling
R-H). A label is part of the fact: every graha on the dial is named, in every frame, with its travel chevron (R15).
1. **Never across the Sun.** A label stands on its dot's side of the Sun's axis (the sign of its e), or on the axis
   when the dot is: on the far side it would put the graha's name where the graha is not (evening for morning).
2. **Never on its own drawn track past one of its own arc end ticks from its dot**, where it would read as the graha
   standing there: tested against the lane as drawn at that angle (Budha's and Śukra's lanes span only [−GE, +GE], so
   beyond them there is no lane to misread), not against the radius alone.
3. **Never in the hub keep-out** and never over another label, chip, tick numeral or dot (the audits).
4. **`RING_MAX` gives way.** A lane-end label normally stays within 38 px of its dot; where no place within 38 px meets
   1–3, the leader lengthens on the dot's side, crossing no label or chip and at most one other track, until one does.
   A label is never dropped and never moves its dot. If no place meets 1–3 at any length, the frame fails closed with
   the error named (it is a layout defect, never a frame to show).
5. **Two preferences are ranked, not hard** (IN-suryantara §9 deltas 18 and 25; ruling C22): a chip off every other
   dialled graha's drawn track or lane at that angle, and a leader that does not run along one of its own graha's
   tracks or lanes (within 2 px of it for more than 4 px, read every 0.25 px, where the two lines read as one). As hard
   rules each failed closed: the first on Śani and Candra in the unknown-time day frames, where a chip with a words
   line is taller than the gap between two tracks; the second on Candra near the new moon, inside its own asta arc.
   The tier groups are, in order: off the other tracks with no leader along its own; the same with one allowed; on
   another track with none along its own; the same with one allowed, each within rule 4's reach. Every order of the
   labels is tried with the first group before the second is allowed, and so on. A label placed in a later group is
   counted in the scene (`labelsOnTracks`, `leadersAlongOwn`); the unit sweep's own reading of the drawn scene equals
   those counts in every frame, the reference birth places none at the 1440 and 1280 bodies in either script, and
   the frames that reach them are listed in IN-suryantara §10.

**Colour.** Ink only; the focused graha's track and dot `--accent`; no hue for combustion (it is not a caution: the
`--c-combust` legacy alias is not used).

**Motion.** Birth ⇄ Transit and every instant change: SCRUB (dots re-sampled from engine series, SU2). The dial is F2
by definition and has no frame switch. No ambient motion.

**Interaction and keys.** One Tab stop; `↑`/`↓` graha (outer to inner), Enter sets the focus object, `←`/`→` move the time
bar's instant ±1 day in Transit mode, `N` now.

**Accessibility.** `aria-roledescription="elongation dial"`; per graha (reference chart) `Mercury 2°46′ east of the Sun, far
side, direct, combust`; the motion table is the spoken list.

**Companion and linking.** The motion table (same values) and the planet table's C/R state chips; graha focus shared
with the tab; the Graha inspector's combustion hero (DESIGN §5 Inspector) is this dial's single-graha form.

**Rule line.** `Elongation from the Sun · combustion astro-core §7.2 · stations transits §3` + `[orb <measure>]`
`[<positions: geocentric|topocentric>]`. Checks: `C/R = engine ✓ · asta and vakra spans = engine ✓`.

**Data.** Exists: `bodies[p].lon`, `bodies[p]` speed and retrograde flag, `dignity.combustion[p]` (`combust`,
`distanceDeg`, `orbDeg`, `measure`, `fellBackToLongitude`), `strength.shadbala[p].cheshta`, `cheshtaKendra`,
`TransitLedger` stations. Requests: **SU1** `synodicCycle`, **SU2** elongation samples (part of GO4), **SU3** both orbs.
Under an unknown birth time: `unknownTime.window`, with SU2 over it and SU1's events inside it (States; its
`maxElongEast` and `maxElongWest` events are Budha's and Śukra's lane and chevron change times), and
`unknownTime.arcs.<P>.stations`, which each R change time equals (T1-08's station times; Tests).

**States.** Sun, Rāhu and Ketu are not dialled (the motion table lists them with `—` and the reason; R19). Unknown birth
time (§1.1 item 8): `Birth` becomes `Birth day`: each graha is drawn as the region its dot sweeps through the birth day
(a hollow `--caution` capsule from the day's least e to its greatest, never a dot at the noon working instant); C and R
are stated for the whole day or from / until the local time they change. Their sources are the engine's (ruling R-U):
the capsule's ends are the least and greatest e of the SU2 interpolant over the birth day [`unknownTime.window` start,
end] (GO4 with `elongation`, §5; the day range of IR-SKY §3.9), and the C and R change times are the SU1 events of kind
`stationRetro`, `stationDirect`, `asta` and `udaya` inside that window (SU1 asked at the window's start, and at its end
too when a new synodic cycle begins in the day); under `combustion.measure = 'kalamsha'` SU1 lists no asta or udaya, so
C reads varying for the whole day from the unknown-time key `dignity.combustion.<P>`, with no change times. Budha's and
Śukra's lane and travel chevron are read from the legs of those SU1 replies over the window, never from `legAt` alone
(its value at the window's start): a `maxElongEast` event inside the window moves the graha from the far lane (east) to
the near lane (west), a `maxElongWest` event from the near lane (west) to the far lane (east), each at its local time;
the capsule then runs along one lane to the ±GE connector and back along the other, and the label, the spoken list and
Copy as text state the change (`far side until 20:05, near side from then` ⟨format⟩), never one lane and one chevron for
the whole day (R-K; IR-SU §4 item 4, vector SU1-UT-3). The motion table's From Sun gives the day's e range from the same
interpolant. Its Motion / day reads `undetermined` in the Varies mark until the engine's day range for `speedLon` ships
(§5, the engine notes; D24), as T1-08's inspector Motion does: no Motion / day range is printed before then. The mean
nodes' rows print their Motion / day as known, since it holds all day (ruling C15, `planetFacts.cellVaries`). The graha
inspector shows the day and no noon value: e and λ as ranges; the distance from the Sun, under `combustion.measure =
'longitude'`, as the range [min, max] of |e| over the SU2 interpolant in `unknownTime.window` (IR-SKY §3.9), and under
`'kalamsha'` as `undetermined` in the Varies mark (the kālāṃśa distance is not |e|, and the engine gives no day range
for it); Motion `undetermined`. Where a new synodic cycle begins inside the day, what the two cycles share is drawn
plain and each end they differ in is a caution stub between the two.

**A refused cycle** (IR-SU §11 Request 14; rulings C2 and C3). Near the ends of the ephemeris SU1 refuses a cycle that
needs a grid point beyond it (`DATE_OUT_OF_RANGE`, IR-SU §1), and that happens on birth dates the app accepts (Maṅgala,
Guru, Śukra and Śani on 1800-06-01; Guru and Śukra on 2399-06-01). A refused graha is never left pending: it is drawn
in the final state below, so every graha is still drawn.
- *Which graha is refused.* In Birth mode with a known birth time, and in Transit mode whatever the birth time, a graha
  whose SU1 call (at the chart's instant, or at the transit instant) is refused. In Birth mode with an unknown birth
  time, a graha whose call at the window's start is refused, or whose second call at its end (made when the first
  reply's cycle ends inside the window) is: the whole day is then refused, the first reply's served part included
  (C2: one source for a graha's C and R within a day; a cycle cut at the first reply's end is drawn nowhere else).
- *Every refused graha.* Its track is drawn plain, with no asta or vakra arc and no arc end ticks; a refused Candra,
  Maṅgala, Guru or Śani keeps the chart's orb marks it stood with while pending, and a refused Budha or Śukra, whose
  lanes span its greatest reach, draws none (IN-suryantara §9 delta 90; `suryantara.test.ts`, delta 50's case at
  1800-06-01); the label's title, the spoken list and Copy as text say `beyond ephemeris` (T1-03's wording).
- *Budha's and Śukra's lane and travel chevron* come from SU2's `ElongationSeries.sense` (C3; the refusal itself
  carries no data): the far lane and an east chevron where the sense is `east`, the near lane and a west chevron where
  it is `west`, drawn as for a served cycle. In Birth mode with a known time S16 asks GO4 with `elongation` over a
  window that starts at the chart's instant, and reads `sense.atStart`; in Transit mode it reads the GO4 the view
  already asks: the last entry of `turns` at or before the instant, else `atStart`; under an unknown birth time it
  reads the GO4 over the window: `atStart` at its start, and each entry of `turns` changes the lane and the chevron at
  its local time, stated as for a served cycle (`far side until 14:52, near side from then` ⟨format⟩).
- *The chevron of a refused Candra, Maṅgala, Guru or Śani* comes from SU2's `ElongationSeries.sense` too (C29; by the
  same rule, it never turns for them: `east` for Candra, `west` for the others), read through the same request as
  Budha's and Śukra's; they have no lane. Under D24 the renderer never supplies the sense.
- *Known birth time, Birth mode.* The dot and label stand at the chart's e, with C and R from the chart
  (`dignity.combustion[P].combust`, `bodies[P].retrograde`); the motion table's row keeps the chart's values.
- *Transit mode, whatever the natal birth time.* The refused graha takes the known-time state at the transit instant,
  from the transit chart (`computeChart` at the committed instant): its e, C, R and motion-table row, never the natal
  chart's and never the unknown-time capsule (the transit instant is known).
- *Unknown birth time, Birth mode* (R-K). The chart's e at the working instant is never shown. The capsule over the
  day range of e and the motion table's From Sun come from SU2 as for a served graha, Motion / day `undetermined`. C
  and R come from the unknown-time keys, never from the chart alone: C is the chart's `combust` for the whole day only
  where `dignity.combustion.<P>` is not in `indeterminate`, and reads varying with no change times where it is; R is
  the chart's `retrograde` for the whole day only where `unknownTime.arcs.<P>.stations` is empty, and otherwise reads
  varying, its change times those stations (T1-08's station times, named without a direction word). An unlisted C
  key is exact only once IR-SU Request 16 lands, and under topocentric settings once Request 7 and transits §12 item 7
  land as well; R's rule is exact under geocentric settings (IR-SU Request 14).

**Tests.** T-ANG: dots at `sunTheta(e)` within 0.01°; arc ends at the engine's e within 0.01°. T-COUNT: asta and vakra
arcs = engine spans in the cycle; one label and one chevron per dialled graha in every frame, including Transit frames
at fractional instants, and no dot without them: a graha's dot, its label with its chevron and its `C` / `R`
superscripts are one series, which lands with the graha's SU1 call (where SU1 refuses, with the refused state's
sources, States) and is a `PendingSeries` until then (§1.11; the chart
carries the C and R facts but not the chevron's direction, the `sense` of SU1's leg, or the label's place,
INSTRUMENTS-PORT §6.8). T-EQ: From Sun, C and R = the motion table and the planet table. Label rules 1–4 hold over a
sweep of the Transit window at whole days and at fractional instants, at the six widths and under Devanagari labels.
With the view at a linked instant (`?at=` in the prototypes), the time bar's pill names the instant the dial shows; a
note about an out-of-range link is audited on its own words, never on the link value it quotes. T-STATE (unknown time):
each capsule spans the day range of e of IR-SKY §3.9 over `unknownTime.window` within 0.01°; each C or R change time is
an SU1 event inside the window within 1 s, and each R change time equals the station in `unknownTime.arcs.<P>.stations`
(T1-08's station times) within 1 s for Me, Ve and Ma, 1.4 s for Ju and 3 s for Sa (IR-SU §4: two bisections inside
the station noise band), under geocentric settings until IR-SU Request 7 lands, so the two surfaces state one fact
(W17); for Budha and Śukra each lane and chevron
change time is an SU1 `maxElongEast` or `maxElongWest` event inside the window within 1 s, and with no such event the
lane and chevron hold all day; Motion / day reads `undetermined` in the Varies mark, and no Motion / day range is
printed (R-U), the mean nodes' rows excepted, which print as known (C15). T-STATE (a refused cycle, States; IR-SU Request 14's charts, its §9 item 11 asserting the engine's
side): every refused graha is drawn, none stays pending; 1800-06-01 with a known and with an unknown time (Maṅgala,
Guru, Śukra and Śani refused; Candra and Budha served; Maṅgala, Guru and Śani a west chevron, Śukra far and east, all
day, from `sense`); 2399-06-01 (Guru and Śukra refused; Guru a west chevron from `sense`); with an unknown time at New
Delhi, the two mixed days 1801-10-23 and 2399-10-01 (Maṅgala refused all day on both; Maṅgala a west chevron from
`sense`); 2399-04-01 with a known time (Guru and Śukra refused; Śukra in its near leg: the near lane and a west chevron,
from `sense.atStart`); 2399-02-16 with an unknown time at New Delhi (Śukra refused all day; `far side until 14:52, near
side from then`, from `sense`); 2399-10-03 with an unknown time at New Delhi (Budha's mixed day: refused all day, the
far lane and an east chevron all day, from `sense`); Transit mode at 1801-10-01 12:00 UT on any natal chart (Maṅgala
refused: its dot, label, C and R from the transit chart; a west chevron from `sense`); Transit mode at 2399-11-20 12:00
UT on any natal chart (Budha refused, in its near leg since its turn of 2399-11-18 12:49 UT: the near lane and a west
chevron; Śukra refused, the far lane and an east chevron; Maṅgala and Guru refused, a west chevron; each from `sense`,
the dot, label, C and R from the transit chart; Candra and Śani served). No transit chart exists outside [1800-02-01
00:00:00, 2399-12-01 00:00:00) UT: it is dated in UTC, and the engine refuses a civil date outside its range
(`DATE_OUT_OF_RANGE`). The tab's instant is held to that span (SCOPE C90), read to the millisecond, so Transit mode
stands where no transit chart exists only at now under a clock outside it (the dial's beyond state): the dial's `→` from
2399-11-30 00:00:00 UT and `←` from 1800-02-01 23:59:00 UT leave the instant where it was, the kit's status announcing
the range message and the dial nothing of its own, and `→` from 2399-11-29 23:59:00 UT and `←` from 1800-02-02 00:00:00
UT move it. With IR-SU Request 16's geocentric half (landed), 2399-04-29 (Śukra's orbs {0.03,
0.03}) and 2399-11-18 (Budha's orbs {22.738147, 22.738147}), each with an unknown time at New Delhi: the graha refused
all day, C varying with no change times. Once Request 7 and transits §12 item 7 land, 2399-04-06 with an unknown time at
40° S 140° E (UTC−6:15), topocentric, Śukra's orbs {29.5, 30}: Śukra refused all day and not combust all day.

---

## 3. Tier 2: later (brief)

Each keeps its verdict's corrections; each must meet §1 and §1.14 before it ships. "Gate" is what must exist first.

Every surface has its instrument or says why not: Today takes I09; Compare takes I22; Ṣaḍbala takes I20 and the Ucca
Dial; Intake has none (a form; its place map and the time-confidence band are its geometry). Dṛṣṭi (I21), muhūrta
(I08) and argalā (I14) stay Tier 2.

| Id | Instrument | Surface | What it is (corrected) | Gate |
|---|---|---|---|---|
| I03 | Viṃśottarī Seed Map | Daśā lanes panel, collapsible `Seed` strip (closed by default) | The 9 nakṣatra arcs from the cut star over W (13°20′ = W/9) above the 120-year time ruler, joined by quadrilateral bands; exchange rates Ke 0.525, Ve 1.5, Su 0.45, Mo 0.75, Ma 0.525, Ra 1.35, Ju 1.2, Sa 1.425, Me 1.275 y/°; birth mark, pre-birth hatch, now pin from `dashaAt`; readout `At birth: MD › AD › PD`; BPHS 46.12–16; tārā labels from a shared `taraOf`; `Show how` replay (disc ≥ 420 px) | DA5 `DashaTree.cut`, `taraOf` moved to `src/shared`, alternates; an acceptance test that it answers a question the lanes do not |
| I08 | Muhūrta Loom | Pañcāṅga | 30 days as sunrise-aligned rows 18–22 px; apertures solid where every rule of a cited profile holds, near-misses dashed with the failing rule named; rule-cost rail; expanded day = the day scroll; absorbs I09's coincidence clause | `docs/spec/muhurta.md` first, one cited profile (Muhūrta Cintāmaṇi, vivāha), engine M1–M8 |
| I09 | Ahorātra Dial | Pañcāṅga / Today | The day [sr₀, sr₁) as a time dial with the Sun's upper transit at top; rings for muhūrtas, horās, eighths, lagna, lunar windows | must pass a kill test against the day scroll with a lagna lane; spec fixes to panchanga §15.1 and §15.3 |
| I11 + I12 | Navāṃśa Spiral (with Fold and Derivation) | Vargas, full-canvas lens | φ = 9λ mod 360; states Ring · Strip · Spiral · D9 ring; seams on the 0/120/240 rays; Fold mode for vargas of the λ·n form (D1, D7, D9, D16, D20, D27 by default) with preimage arcs; the 108-pāda layer on the nakṣatra wheel (absorbs vision I13) | engine E-a…E-f, including the pāda/D9 boundary disagreement at λ = 46.666666666666664 |
| I14 | Ārūḍha Mirror | Jaimini | Layers Mirror · Argalā · Rāśi dṛṣṭi; P = 2L − H as a reflection; the BPHS 29.4–5 fold shown, six-row table; argalā's four outcomes; rāśi-dṛṣṭi key from BPHS 8.6–9 | the pāda/pada naming fix; engine requests 1–3 of the verdict |
| I16 | Gocara Vedha Ring | Transit | F3 from the natal Moon sign: 8 lanes in kakṣyā order (Śa Gu Ma Sū Śu Bu Ca, nodes innermost), favourable rail 2 px, Phaladīpikā 26.2 tables, vedha pairs as bar-ended lines; its time lens is T1-03 | R1–R5 of the verdict; the vedha table keyed and oracle-checked |
| I17 | Sarvatobhadra Vedha | Transit | The 81-cell cakra with vedha lines | a keyed, sourced 81-cell table (North Star deferred list) |
| I18 | Ecliptic Ribbon | Overview | Focus form of the Research sky strip; latitude ±9° at ×6 | Research density (deferred, SCOPE); grahaṇa part waits for E13b (deferred) |
| I19 | Svadeśodaya Ring + sky plate | Pañcāṅga | Rising times of the 12 signs at the place; the 12 sum to one sidereal day (check) | the sāriṇī table built first; a `lagnaSarini` channel shared with I08 and I09 |
| I20 | Ṣaḍbala Ledger | Strength · Ṣaḍbala | Extends the shipped `StrengthBar`: ratio mode, aligned mode with the BPHS 27.34–36 minima, flags, derivation panel with `--dur-explain` | none beyond the shipped data; scheduled after Tier 1 |
| I21 | Dṛṣṭi Field | Overview | The aspect web (`display.aspects`), each graha's outgoing profile as a polar line with jumps, the whole-sign staircase, the received field F(λ) equal to drik/bhāva dṛṣṭi; rule key of 4 curves | `src/shared/astro/drishti.ts` shared with the engine; `ChartResult.strength.drishti` matrix |
| I22 | Guṇa Triangle / Kuja Grid | Compare | 36 dots for the 36 guṇas; 38 score segments; doṣas separate; no parihāra total | the Compare surface (S3) and `computeMatch` |
| I23 | Tājika Itthaśāla Strip | Varṣaphal | Applying/separating aspects with filled/open arrowheads | blocked: varṣaphal is deferred (SCOPE) |
| — | Ucca Dial (dignity as geometry) | Strength · Ṣaḍbala, inspector | Each graha on its own ring centred on its deep-exaltation point: the distance to the debilitation point is the uccabala (BPHS 27, one third of the arc in virūpas), with the mūlatrikoṇa and own-sign arcs as bands, so dignity reads as a position, not a word | the engine's dignity and uccabala as they ship; one external vector per graha; no new score |
| — | Adhipati chains (layer of T1-08) | Overview · Bhāveśa Web | Graha-level chains drawn on the web's ring: each graha to its sign lord (dispositor), on to a final dispositor or a cycle; a second layer for the nakṣatra-lord chain. No morph (the I15 kill stands): the web keeps its shape and the chain lights in place | T1-08 shipped; the chains from the engine (one function shared with the Jaimini view), never re-derived in the renderer |
| — | Bhāva Chalit overlay | Overview companion chart, Sandhi Ladder | The chart's own house cusps (madhya and sandhi from the chosen house system) over the whole-sign wheel; a graha whose chalit bhāva differs from its rāśi bhāva is marked and named. Traditional chalit chart stays available as its own chart | the engine's chalit houses as they ship; T1-06 request BT3 (the chalit fact) |
| — | Avasthā strip | Inspector, Strength | Bālādi states as the five equal parts of the sign (reversed in even signs), with the graha's place on them; jāgradādi and dīptādi listed beside, each with its source and the setting that decides it | the engine's avasthā sets as they ship, each rule sourced; the even-sign reversal covered by a test |
| — | Graha yuddha marker | Overview, Transit | When two of Ma Bu Gu Śu Śa stand within the war orb, a bracket joins them with the winner named by the rule in force (settings `yuddha`), on the chart and on the transit wheel | the engine's yuddha rule with its settings named (a disputed rule is tagged, as T1-09 does) |
| — | Special points layer | Transit wheel, companion chart | Bhṛgu bindu and the other special points the engine computes as small marks on the wheel, so a transit over them reads at a glance | the engine's special points as they ship |
| — | Yoga figures on the wheel | Yogas | T1-09's second surface: chords on the sign wheel | T1-09 shipped and used |
| — | Kakṣyā layer on the nakṣatra wheel | Transit | T1-05's Graha ring as a wheel layer | T1-05 shipped |
| — | Navatārā lens | Transit wheel | Tārā labels on the nakṣatra band from the janma star (spun off from I03) | shared `taraOf` |
| — | Bhāva river events band | Daśā | T1-02's events lane | storage request ST1 approved |
| — | Udaya layer (layer of T1-01; ruling R-C) | Pañcāṅga · Orrery | The cycles' sunrise ticks on the tithi bezel, the nakṣatra band and the yoga ring (a cell no tick falls in is kṣaya, one two fall in is vṛddhi), the kṣaya band and vṛddhi bars on them, the open tick of a sunrise near an element's end (nearBoundary), and the avoid hatch on the Viṣṭi karaṇas and on Vyatīpāta and Vaidhṛti. **Why it moved:** T1-01's 3-second read clauses 2 (kṣaya / vṛddhi) and 3 (the hatch) were never read from the drawing. Evidence: every blind read of the Orrery (I8, T-COMP; three in the first design pass, then rounds 1 and 2 of the redesign, each on `?bare=1` renders, Day, reference chart, 1440, light and dark, 2x, Sky and `?view=sun`) read clause 1 only. Round 1: clause 2 took minutes of zooming and was checked against the readout's words, the faded past flags were unexplained, clause 3 was worked out from cell positions with the hatch near invisible in the dark scheme. Round 2, after the rework (heavier flags, past flags dropped, the hatch at 3× coverage and kept off the flag zone): the reader again took both clauses from readout lines 3 and 4 (the prototype's four-line readout: line 3 the kṣaya / vṛddhi and near words, line 4 the yoga and karaṇa), counted the yoga ring's two copies as four kṣaya cells and placed them on the nakṣatra band (nothing marks the narrow ring as yoga), and told the Viṣṭi hatch from the yoga hatch only after zooming. The Orrery keeps the tithi at a glance and states kṣaya / vṛddhi (and the near-boundary sunrises) in its readout words, checked against the engine (T1-01). **Carried with the layer out of S15** (ruling R-L; INSTRUMENTS-PORT §10): R14's sunrise ticks in their time states; the unit tests that place one tick per `CycleSunrise` at frame(elong, moonLon or yogaSum at that sunrise) within 0.01° and hold `ticks ⇔ kṣaya/vṛddhi ✓`; the T-FAIL of a tick contradicting a kṣaya flag; the e2e of 0 tick / flag mismatches over 2025–2027 at Delhi and London (each comparison naming its sunrise convention, R-J); the tick REVEALs (instant under reduced motion); the nearBoundary hollow tick named in its title | a blind read with no answer text on screen (no readout line naming the kṣaya / vṛddhi elements or the hatched ones: SCOPE I8, no caption) that reads clauses 2 and 3 from the drawing at 1x in both schemes; the yoga ring marked as yoga and one flag per yoga, not per copy; the hatch told apart by limb |

---

## 4. Killed (do not re-propose)

| Proposal | Reason |
|---|---|
| Traditional graha palette as identity (vision G2) | Measured failures in §1.4: Moon and Venus indistinguishable (ΔE 7.3 / 4.8), white on white 1.00:1, Saturn 1.92:1 on dark, Jupiter ΔE 13.5 from `--caution`, Sun ΔE 9.7–19.0 from `--lagna`, Sun/Mars ΔE 2.5 under deuteranopia; breaks DESIGN I3/I4 |
| Daśā wheel / standing polar daśā clock (vision I3) | A life is not a recurring cycle; the 120-year circle never closes for a person, and polar arcs make equal durations unequal in area; the lanes and T1-02 answer the same questions linearly |
| Life spiral (vision I4) | Outer turns give a year more length than inner ones, so arc ≠ duration (fails T-TIME by design); replaced by T1-03 |
| Ṣaḍbala radar / petals (vision I9) | Shape depends on arbitrary axis order and area grows with the square of the value; replaced by I20's aligned bars |
| SAV rose or area-true petals | Area for a single quantity; T1-05 uses constant-width bars (length only) |
| Any pie, donut, sunburst | Area/angle for quantities; no rule of the tradition is a part-of-whole |
| Convergence strip (I01) | A composite score of independent factors is interpretation, not computation (no composite scores) |
| Lord-hue edges (I01) | Hue identity rejected (§1.4) |
| Hatched "indirect" link tier (I01) | Hatch means veto/avoid; indirect reasons stay in hover text |
| Split half-rows and timed split/cross-fade in the Bhāva river (I01) | Two facts in one row could not be told apart at the third rung; motion carried no meaning |
| Lattice lens and dial ⇄ lattice morph (I02) | Duplicated the day scroll; a morph between unrelated geometries teaches nothing |
| 16-ring polar varga loom (I11 standalone) | 16 rings at ≤ 9 px fail label packing; its Fold idea moved into I12 |
| Kāraka fan and its varga-ruler half (I13) | The fan hid the margin that matters; the varga ruler moved to T1-04 |
| Kota and other figure cakras (I17) | No keyed, sourced tables; decorative |
| Dispositor morph mode (I15) | Re-laid the web on every change, so the reader lost the shape the web exists to show |
| Parihāra total (I22) | A composite score; doṣa cancellations stay listed |
| Gallery of yoga small multiples (I24) | Many tiny charts fail the packer at XS and dilute the one figure that is selected |
| Krūra/saumya stroke weights (synthesis) | Natures depend on settings (Moon by pakṣa, Mercury by association); a stroke would show a disputed class as geometry |
| Double hairline for vakra (I07 original) | Collides with the node texture; vakra is dash 4/3 everywhere (§1.5) |
| `--yoga-undetermined` token (I24) | "Undetermined because the birth time is unknown" is the `--caution` meaning; a new token would split one meaning in two |
| Hatch for "below resolution" (I04) | Hatch means veto; below resolution is a birth-time state (`--caution` wash with a dotted outline) |
| Stipple bands for unresolved lanes (I01) | Reads as the dotted "conditional" texture; replaced by the midline and words (A1) |
| Ambient, idle or autoplay animation; red/green good/bad | Motion must mean something (§1.6); `--positive`/`--negative` never on instruments |

---

## 5. Engine requests (grouped)

Every request follows SCOPE's engine rule: spec delta first (`docs/spec`), then TypeScript, at least one **external**
vector per rule (published worked example, JHora/PyJHora output or an almanac), and a paired oracle in `oracle/py`.
Series requests return samples with value **and** derivative so the renderer can interpolate with cubic Hermite, and
state `maxErrorDeg` (≤ 0.01°). All run in the engine process; the renderer only asks. A signature below is a sketch:
`chartId` stands for the request's `{ input, settings }` pair, and the exact request and result shapes are IC §4's
(INSTRUMENTS-PORT §5.2, §5.4).

**Sky series and transits**

| Id | Request | Returns | Consumers |
|---|---|---|---|
| GO4 | `transitSeries(chartId, bodies, start, end)` | per body samples {jdUt, lon, speed} at adaptive step, `maxErrorDeg`; same position function as the chart (topocentric when set); SU2: elongation samples too, for T1-10 over the view's window, or over the birth day (`unknownTime.window`) under an unknown birth time (R-U), and for each of SU1's six grahas the leg sense over the window (`ElongationSeries.sense`, rulings C3 and C29), which T1-10 reads where SU1 refuses | T1-03, T1-10 (SU2), T1-05 instant |
| PA1 | `sunMoonSeries(place, start, end)` | {jdUt, sunLon, moonLon, elong, yogaSum, phaseK (the Moon's illuminated fraction), and their rates} in the **calendar** basis | T1-01 |
| GO1 | `transitSignSpans(chartId, bodies, start, end)` | per body half-open sign spans, retrograde exits and re-entries separate; 120 years of Ma Ju Sa Ra Ke < 500 ms | T1-02, T1-05 (the loupe's default sign, IR-SKY R2) |
| GO2 | `gocaraAspectSpans(chartId, body, targetSign, start, end)` | spans of occupying and of aspecting (Ju 5/7/9, Sa 3/7/10, whole sign), tagged `[modern]` for aspect-in-transit | T1-02 |
| GO3 | `doubleTransitSpans(chartId, X, variant)` | spans where both Ju and Sa relate to X; variant `X` or `X or lord's sign` `[unverified]`; one implementation in `src/shared/astro/doubleTransit.ts` used by the engine | T1-02 |
| GO5 | `transitContacts(chartId, bodies, natalPoints, start, end)` | each crossing of a natal longitude with its pass number (1, 2, 3 for the planets; longer runs for the true node, IR-GO §5.3) and motion | T1-03 |
| GO6 | `houseFrom(sign, refSign)` in `src/shared/astro` | the engine's inclusive count as one pure function the engine itself uses (like `gochara.ts`) | T1-03 gutter |
| SU1 | `synodicCycle(chartId, body, instant)` | last and next conjunction, the stations with e, asta spans with e at entry/exit, greatest elongations (Me, Ve), the leg (`near`/`far`) at the instant; under an unknown birth time asked at `unknownTime.window`'s start (and at its end when a new cycle begins in the day), its `stationRetro`, `stationDirect`, `asta` and `udaya` events inside the window are T1-10's C/R change times (R-U), and its `maxElongEast` and `maxElongWest` events inside it Budha's and Śukra's lane and chevron change times (IR-SU §4 item 4); a cycle that needs a grid point beyond the ephemeris is refused (`DATE_OUT_OF_RANGE`), and T1-10 draws that graha's refused state (T1-10 States; rulings C2, C3) | T1-10 |
| SU3 | combustion orbs per motion | the direct and the retrograde orb per graha, with the measure | T1-10 |

**Pañcāṅga**

| Id | Request | Returns | Consumers |
|---|---|---|---|
| PA2 | `panchangaCycle(place, instant)` | for the tithi, nakṣatra and yoga cycles containing the instant: every element span, every sunrise in the cycle, and per element `kshaya` / `vriddhi` by the udaya rule (panchanga §9.3) | T1-01 |
| PA3 | `calendarYear(place, year)` | amānta months with start/end new moons, saṃkrānti instants, `adhika`, `kshayaFollows`, and the margins (new moon to saṃkrānti) | T1-01 Year scope |
| PA4 | `karanaNameOf(index, settings)` | the name under `panchanga.karana.fixedOrder` (the UI never derives it) | T1-01 |
| PA5 | `yogaVriddhi` | the yoga's vṛddhi flag per day, like `tithiVriddhi` | T1-01 |

**Daśā**

| Id | Request | Returns | Consumers |
|---|---|---|---|
| DA1 | `bhavaLinks(chartId, X, reference, opts)` | per lord: `rules`, `occupies`, `aspects`, `conjunctLx`, `aspectsLx`, `rulesDusthanaFromX: 6 \| 8 \| 12 \| null`, reasons (kind + source; the `dusthana` reason's `qualifier`, `excepted`, `disputed` or null, marks the rail, ruling C5), plus the bhāva kāraka (BPHS 32.31–34) and the matter varga | T1-02 |
| DA2 | `dashaBoundaryEnvelope(system, U)` | per boundary the signed shift for −U and +U | T1-02, T1-06 |
| DA3 | `expandDashaWindow(system, start, end, depth)` | all periods to `depth` meeting the window (zoom without per-parent calls) | T1-02 |
| DA4 | `dashaLordRelation(a, b)` | the count of b from a and of a from b (the `n/m` of "Between the lords") | T1-02 strip, inspector |
| DA5 | `DashaTree.cut` | the seed's cut star and arc | Tier 2 I03 |

**Strength and aṣṭakavarga**

| Id | Request | Returns | Consumers |
|---|---|---|---|
| AV1 | `nextKakshyaBindu({ input, settings, body, jdUt, observer })` | the next entry into a kakṣyā whose lord gave a bindu; `observer?: Place \| null` is the place the search observes from under topocentric positions (absent or null, the birthplace; not read under geocentric positions) | T1-05 |
| AV2 | `shodhanaTrace` | per target and sign, the trikoṇa and ekādhipatya branch taken | T1-05 |
| AV3 | `bavOffsets` | the BAV contributor offset table in force (`bavVariant`) | T1-05 Stamp |
| AV4 | kakṣyā source citation | the classical reference string for the rule line | T1-05 |
| AV5 | SAV ranges for unknown time | per sign min/max over the birth date | T1-05 |
| AV6 | per-contributor and per-cell unknown-time keys | `ashtakavarga.prastara.<C>` in `indeterminate`, listed for the Lagna iff it takes two signs over `unknownTime.window` and for a graha C whose sign changes over it. Ruling C9 extends it to cells: `ashtakavarga.prastara.<P>.<C>.<s>` exactly where that cell's bindu differs across the day's span, the contributor key staying as the union (IR-AV, after IR3) | T1-05, T1-03 |

**Birth-time sensitivity**

| Id | Request | Returns | Consumers |
|---|---|---|---|
| BT1 | `sensitivityWindow(chartId, W)` | every fact's flips in [−W, +W] (cap 64, `null` beyond) | T1-06 |
| BT2 | part identity | the D60 (and other named-part) names at each flip | T1-06 |
| BT3 | new fact kinds | horā lord, day/night, bhāva chalit of each graha, kāraka assignment | T1-06 |
| BT4 | `dashaShift(system, ms)` | the daśā dates at a trial offset (for the drift sawtooth) | T1-06 |
| BT5 | `wallAt(chartId, ms[])` | birthplace clock readings for axis ticks | T1-06 |
| VA1 | `SensitivityResult.vargaCells` | per varga and graha, sign changes within ±U (never the Lagna: its varga changes are the `lagna` facts) | T1-04 |
| VA2 | `vimshopakaDayRange` | unknown birth time: per scheme and graha, the lowest and highest score over `unknownTime.window`, every grade the day takes, and per contribution the lowest and highest viśva, from the unknown-time Viṃśopaka walk | T1-04 |
| JA1 | `karakaOrderStability(chartId, W)` | instants within ±W at which any kāraka rank swaps | T1-07 |
| JA2 | `advancementRange(chartId, U)` | per graha the advancement interval over ±U | T1-07 |
| JA3 | kāraka scheme alternates | the assignment under the other scheme | T1-07 |
| JA4 | `karakaDay(chartId)` | unknown birth time: over `unknownTime.window`, each rank's holders in turn with their UT stretches, each graha's advancement range (Rāhu's as 30° − d), and each AK's kārakāṃśa over its stretch | T1-07 |

**Overview and yogas**

| Id | Request | Returns | Consumers |
|---|---|---|---|
| OV1 | `bhaveshaTable(chartId, reference)` | per house: sign, lord, `lordHouse`, `countFromHouse`, `ownHouse`, source; `reference` is the Lagna, or the Moon (Candra lagna) when the birth time is unknown and every sign holds over the day; the occupants of a house in the companion chart's order, by degree with the time known and in graha order under an unknown time (ruling C80) | T1-08 (and the planet table's Owns column, which must stop deriving it) |
| OV2 | `lordshipCycles(chartId, reference)` | the terminal structure of the house → lord's-house map (fixed points, cycles, which houses reach which), from the same `reference` as OV1 | T1-08 |
| OV3 | chalit convention | bhāva chalit occupancy and the lordship map under it | T1-08 |
| YO1 | structured condition refs | per `YogaCondition`: `refs` {grahas, houses (from Lagna), signs, from, count, role} | T1-09 |
| YO2 | figure template id | per catalog id the family figure | T1-09 |
| YO3 | condition labels | the condition in words (from the yogas §2 grammar) | T1-09 |

Engine notes from T1-08 for the unknown birth time (IC records them; they serve §1.1 item 8 on every surface):
per-graha dignity indeterminate keys (`dignity.dignity.<P>`), so a dignity held all day (the Sun in Siṃha within its
mūlatrikoṇa degrees) is not shown undetermined only because the whole dignity section is; and a day range for
`bodies[].speedLon`, so Motion (T1-08's inspector, T1-10's Motion / day; ruling R-U) can print a range instead of
`undetermined` (D24). The latitude's day range exists (`unknownTime.arcs.<P>.latLo` / `latHi`, unknown-time UT-8,
ruling W14) and is used now.

**Storage**

| Id | Request | Returns | Consumers |
|---|---|---|---|
| ST1 | `ChartInput.events: LifeEvent[]` | {id, date, precision `day \| month \| year`, label, kind}, encrypted with the vault | T1-02 events band (Tier 2 until approved) |

---

## 6. Build order and acceptance

1. **Grammar first** (one package): A1–A8 in `DESIGN.md`, the three motion tokens and three colour tokens in
   `tokens.css`, `sunTheta` and `countTheta` beside `wheelTheta`, the card chrome, `__verify.instruments`, the rule-line
   component, the checks component with fail-closed behaviour, and the e2e helpers for T-ANG / T-TIME / T-COUNT /
   T-EQ.
2. **Instruments on existing data** (parallel, disjoint files): T1-04 Varga Strata, T1-05 Kakṣyā Field (without
   Stamp, Śodhana branches, next-entry chips), T1-07 Kāraka Ladder (without JA1/JA2 layers), T1-06 Sandhi Ladder on
   ±U (without BT1–BT5 layers), T1-09 list and clause table with participant rings.
3. **Engine requests** in the order the instruments need them: GO4, GO6, PA1, PA2, SU1, SU3, OV1, OV2, DA1, GO1,
   GO2, YO1–YO3, BT1, then the rest. Each lands with its oracle.
4. **Instruments on new data**: T1-03, T1-01, T1-10, T1-08, T1-02, T1-09 figures, then the deferred layers of step 2.
5. **Detail QA** per instrument: the §1.14 table (T-STATE, T-DIR and T-COMP included), light and dark, the six widths,
   frame strips for each MORPH/SHIFT,
   and a side-by-side review against the reference renders so each instrument reads as part of the Observatory family
   (same card, same type, same lanes, same ink), and a VoiceOver pass per instrument on the packaged app
   (INSTRUMENTS-PORT §7.1; ruling R-Q).
6. **Convergence (I10).** Prototype fix rounds follow the screen-pass rule: after the first QA round only new blocker
   or major findings are raised; at most four rounds; what is left is listed, not hidden. Closed 2026-12-09 (ruling
   R-H): the prototypes are frozen design references, and what was left open is a named acceptance test in its port
   package (INSTRUMENTS-PORT §6, §9.2).
