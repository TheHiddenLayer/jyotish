/**
 * T1-01 Pañcāṅga Orrery (S15; docs/spec/redesign/IN-orrery.md; INSTRUMENTS-PORT §6.7): the Pañcāṅga view's instrument
 * beside its companion (the day bar, the head, the limb list, the day scroll and the calendar lines). T-TRAD; T-EQ (each
 * ring's current cell = the limb list's element); T-LINK both ways (a limb row outlines its cell; a dial cell REVEALs
 * its row and its day-scroll segment); the keys (←/→ ±1 h, ⇧ ±1 day, ↑/↓ ring focus, Space play / pause, N now, S
 * frame) and the day scroll's now line following the instant; the date field ↔ instant (R21); the Moon-hand drag;
 * Sky ⇄ Sun; the near-boundary fixture (S15-A2, S15-A5) and `[` / `]` from it; the polar fixture (S15-A1); the unknown
 * time (S15-A6); T-AUDIT at 1440 and 1280 in light and dark and at the reduced heights; T-IDLE; T-PERF (S15-A4) with
 * the load average; the state coverage.
 *
 * The fixtures are frozen: the page's `Date.now` is fixed at the fixture's instant (every read of now in the renderer
 * is `Date.now`; the app reads now again on a visibility change) and the view follows now, so every line is the same
 * in every run. Playwright's clock is not used for this: installed here, it would stand under the motion step's strips. Their expected lines
 * are the engine's at those instants under the default settings (`orrNames` over `dayPanchanga`, `sunMoonSeries` and
 * `panchangaCycle`, computed 2026-12-12; IN-orrery §12).
 */
import { readFileSync } from 'node:fs'
import { auditInstrument, axTree, coldMount, copyEqualsSpoken, devStrings, freshTab, hostBLoad, idle, linkBothWays, noNoonValues, perf, registry, ruleLineSet, settled, spokenInTree, stateCoverage, tDir, traditionManifest, viewSwitch } from '../../lib/instruments.mjs'
import { decodePng } from '../../lib/varies.mjs'
import { chartTab, newChart, startTab } from './sandhi.mjs'

const ID = 'orrery'
const CARD = `[data-inst="${ID}"]`
const SVG = `${CARD} svg.inst-svg`
const VIEW = '.tab-panel:not([style*="none"]) .view-panchanga.pv-root'
const UNKNOWN = 'E2E Orrery Chennai, time unknown'
/** The kit's second chart (test/fixtures/instrument-states.json `secondChart`), saved under this lane's name. */
const SECOND = 'E2E Orrery second chart'
/**
 * The near-boundary fixture (S15-A2): the prototype's Howrah row at 2026-12-07 10:48 IST; its soonest near sunrise is
 * 2026-12-13 (a nakṣatra end). Each line's forms are its ladder's, longest first (the dial draws the longest that fits);
 * `flags` are the engine's kṣaya / vṛddhi still to come, sorted. `]` from it lands on the new moon of 2026-12-09
 * 00:51:51 UTC (06:21 IST), `[` from there on the one of 2026-11-09 07:02:06 UTC (12:32 IST); the tithi there is
 * Śukla Pratipadā (index 0).
 */
const NEAR = {
  place: 'Howrah',
  lat: 22.57688,
  lon: 88.31857,
  at: '2026-12-07T05:18:00Z',
  soonest: '2026-12-13',
  limb: 'nakṣatra',
  lines: {
    1: ['2026-12-07 10:48 IST · now · today’s sunrise 06:07', '2026-12-07 10:48 IST · now · sunrise 06:07', '2026-12-07 10:48 IST · now'],
    2: ['Elongation 339°55′ · Sun Vṛścika 20°52′ · Moon Vṛścika 0°47′'],
    3: [
      'no sunrise (kṣaya): yoga Śiva, Indra · two sunrises (vṛddhi): Amāvāsyā, Uttarāṣāḍhā',
      'no sunrise (kṣaya): yoga Śiva, Indra · two sunrises (vṛddhi): Amāvāsyā, UĀṣā',
      'kṣaya: yoga Śiva, Indra · vṛddhi: Amāvāsyā, Uttarāṣāḍhā',
      'kṣaya: yoga Śiva, Indra · vṛddhi: Amāvāsyā, UĀṣā',
      'no sunrise (kṣaya): 2 yogas · two sunrises (vṛddhi): 1 tithi, 1 nakṣatra',
      'kṣaya: 2 yogas · vṛddhi: 1 tithi, 1 nakṣatra',
    ],
    4: ['sunrise near an end: 2026-12-13 (nakṣatra)', 'near an end: 2026-12-13 (nakṣatra)'],
    5: ['yoga Sukarmā · karaṇa Viṣṭi (Bhadrā)', 'yoga Sukarmā · karaṇa Viṣṭi', 'Sukarmā · Viṣṭi'],
  },
  flags: ['kshaya:yoga:19', 'kshaya:yoga:25', 'vriddhi:nakshatra:20', 'vriddhi:tithi:29'],
  next: {
    at: '2026-12-09 06:21 IST',
    flags: ['kshaya:tithi:15', 'kshaya:yoga:19', 'kshaya:yoga:25', 'vriddhi:nakshatra:20'],
  },
  prev: {
    at: '2026-11-09 12:32 IST',
    flags: ['kshaya:nakshatra:26', 'kshaya:tithi:11', 'kshaya:tithi:19', 'kshaya:yoga:14', 'kshaya:yoga:21', 'vriddhi:nakshatra:23', 'vriddhi:tithi:29', 'vriddhi:tithi:7', 'vriddhi:yoga:8'],
  },
}
/** The polar fixture (S15-A1, S15-A5): Tromsø at 2026-11-12 13:00 CET; the tithi and yoga cycles unclassified, no flags. */
const POLAR = {
  place: 'Tromsø',
  at: '2026-11-12T12:00:00Z',
  lines: {
    1: ['2026-11-12 13:00 CET · now · today’s sunrise 09:26', '2026-11-12 13:00 CET · now · sunrise 09:26', '2026-11-12 13:00 CET · now'],
    2: ['Elongation 35°41′ · Sun Tulā 25°52′ · Moon Dhanus 1°34′'],
    3: [
      'tithi, yoga: not classified (a day of the cycle has no sunrise) · nakṣatra: no kṣaya or vṛddhi still to come',
      'tithi, yoga: not classified (a day of the cycle has no sunrise) · nakṣatra: no kṣaya or vṛddhi',
      'tithi, yoga: not classified (no sunrise) · nakṣatra: no kṣaya or vṛddhi',
    ],
    4: [''],
    5: ['yoga Sukarmā · karaṇa Gara', 'Sukarmā · Gara'],
  },
}
/**
 * The state coverage's `polar place` (IK.md §16): Tromsø at 2026-12-20 12:00 CET, in its polar night, the record's
 * SUNRISE_POLAR note `No sunrise at this place for 2026-12-20: …` (the host step's Home Today case at Tromsø).
 */
const POLAR_NIGHT = { place: 'Tromsø', at: '2026-12-20T11:00:00Z' }
/**
 * The bus's range at its edge (SCOPE C90; IN-orrery §1): Los Angeles at 2026-12-20 05:00 PST, before the day's sunrise,
 * so the view's day is 2026-12-19 and the same clock on that Vedic day of 2399-11-30 is 2399-12-01 05:00 PST, past the
 * range's end (2399-12-01 00:00 UT) though the date is in range.
 */
const RANGE_EDGE = { place: 'Los Angeles', at: '2026-12-20T13:00:00Z', day: '2026-12-19', past: '2399-11-30', nearest: '2399-11-30 15:59', beyond: '2399-12-01' }
const RANGE_SAID = 'Dates from 1 February 1800 to 30 November 2399 are supported.'
/** What a date in range whose same clock lies past the range says, before the instant it moves to (names.ts `heldWords`). */
const RANGE_HELD = 'The same clock time lies past the supported range: the view moves to its last minute, '
/**
 * The range's first day (SCOPE C146; IN-orrery §5): Tokyo, whose day dated 1800-02-01 starts at its sunrise, 1800-01-31
 * 21:46 UT, before the range's first instant. The page's clock at 2027-01-09 07:10 JST; `from`, entered first, puts the
 * instant at 1801-01-08 07:10 local mean time, before that day's sunrise (07:15), in the Vedic day of 1801-01-07; then
 * `first`: the same clock is 1800-02-02 07:10, after that day's sunrise (07:04), outside the 1800-02-01 record, and the
 * day before it lies before the range, so the move takes the range's first instant, 1800-02-01 00:00 UT, `at` on the
 * record's clock (UT + 9:18:46, 4 × 139.69171° E). `pa2From`: the first whole minute on that clock at which PA2 is asked
 * (SCOPE C163; IN-orrery §3), derived by hand: JD_UT_MIN + 70 d = 2378496.548 + 70 = JD 2378566.548, 1800-03-12 00:00 UT
 * (JD 2378566.5) + 0.048 d (69.12 min), so 01:09:07.2 UT; + 9:18:46.0 (558.76684 min) is 10:27:53.2 on the record's
 * clock, and the first whole minute at or after it 10:28.
 */
const RANGE_START = { place: 'Tokyo', now: '2027-01-08T22:10:00Z', from: '1801-01-07', fromAt: '1801-01-08 07:10', first: '1800-02-01', at: '1800-02-01 09:18', pa2From: '1800-03-12 10:28' }
/**
 * PA2 at the first minute its words name (SCOPE C163; IN-orrery §3; the fix pass's verify of r2-16): at Tokyo, the
 * page's clock at 10:28:20 JST (01:28:20 UT), `date` entered moves the instant to the same clock on that date by whole
 * days and whole minutes (`sameClockDaysOn`), so its UT seconds stay 20. Derived by hand: 1800-03-12 01:28:20 UT reads
 * 10:47 on the record's clock (UT + 9:18:46.0), 19 minutes past 10:28, so the instant is 01:09:20 UT, 10:28:06 there.
 * It lies inside PA2's span (from 01:09:07.2 UT), and its nearest whole minute, 01:09:00 UT, lies before it.
 */
const PA2_EDGE = { now: '2027-01-09T01:28:20Z', date: '1800-03-12', at: '1800-03-12 10:28' }
/** What a move whose same clock lies before the range says, before the instant it moves to (names.ts `heldWords`). */
const RANGE_HELD_BEFORE = 'The same clock time lies before the supported range: the view moves to its first instant, '
/** The cold view switch's years: from `YEAR.at` on to this year, then back from it to the last (inside the bus's range). */
const COLD_YEARS = { last: 2390, first: 1810 }

/**
 * The page's now for the cold view switch's n-th run (n ≥ 1): a year that no run before it used, so no series it asks
 * is cached, inside the bus's range with a decade to spare at each end (SCOPE C90). `YEAR.at` n years on up to 2390,
 * then n − 364 years back from it, down to 1810. Run S15-w4-r1 went a year on each run past 2399-12-01, once the kit's
 * switch made more runs (those holding a series until the paint): the now was outside the range, the day record could
 * not be computed, and the view asked nothing. A whole minute (`YEAR.at` is 06:30:00, and n years on adds whole
 * quarter days): the kit's `switchRun` counts a minute turned only where the page's clock moved, and this one is frozen
 * (review 1 of wave 4: before that rule, a now on a whole minute made 178 runs again, so the step set it 30 s past the
 * minute; review 2: that offset no longer worked round anything, and is gone).
 */
function coldNow(n) {
  const y0 = new Date(YEAR.at).getUTCFullYear()
  const up = COLD_YEARS.last - y0
  const k = n <= up ? n : up - n
  if (y0 + k < COLD_YEARS.first) throw new Error(`the cold view switch's run ${n} has no year left in ${COLD_YEARS.first}–${COLD_YEARS.last}`)
  return new Date(Date.parse(YEAR.at) + k * 365.25 * 86_400_000).toISOString()
}
/**
 * T-STATE's polar case (T1-01 States; INSTRUMENTS-PORT §6.7): Murmansk (the gazetteer's row 524305) at 2028-02-02 12:00
 * MSK, where the yoga cycle (2028-01-12 to 02-07) has no udaya classification, the tithi and nakṣatra cycles flag kṣaya
 * and vṛddhi still to come, and the sunrise of 2028-02-27 lies near a nakṣatra end. Found by a search of every gazetteer
 * row at |lat| ≥ 65.5°, 2025–2030, cycle by cycle (IN-orrery §12); the lines are the engine's at the instant.
 */
const POLAR_NEAR = {
  place: 'Murmansk',
  at: '2028-02-02T09:00:00Z',
  soonest: '2028-02-27',
  limb: 'nakṣatra',
  lines: {
    2: ['Elongation 73°32′ · Sun Makara 18°46′ · Moon Meṣa 2°19′'],
    3: [
      'yoga: not classified (a day of the cycle has no sunrise) · no sunrise (kṣaya): Kṛṣṇa Tṛtīyā, Rohiṇī · two sunrises (vṛddhi): Kṛṣṇa Caturdaśī, Kṛttikā, Uttarabhādrapadā',
      'yoga: not classified (a day of the cycle has no sunrise) · no sunrise (kṣaya): Kṛ 3, Roh · two sunrises (vṛddhi): Kṛ 14, Kṛt, UBhā',
      'yoga: not classified (a day of the cycle has no sunrise) · kṣaya: Kṛṣṇa Tṛtīyā, Rohiṇī · vṛddhi: Kṛṣṇa Caturdaśī, Kṛttikā, Uttarabhādrapadā',
      'yoga: not classified (a day of the cycle has no sunrise) · kṣaya: Kṛ 3, Roh · vṛddhi: Kṛ 14, Kṛt, UBhā',
      'yoga: not classified (no sunrise) · kṣaya: Kṛ 3, Roh · vṛddhi: Kṛ 14, Kṛt, UBhā',
      'yoga: not classified (no sunrise) · no sunrise (kṣaya): 1 tithi, 1 nakṣatra · two sunrises (vṛddhi): 1 tithi, 2 nakṣatras',
      'yoga: not classified (no sunrise) · kṣaya: 1 tithi, 1 nakṣatra · vṛddhi: 1 tithi, 2 nakṣatras',
    ],
    4: ['sunrise near an end: 2028-02-27 (nakṣatra)', 'near an end: 2028-02-27 (nakṣatra)'],
    5: ['yoga Sādhya · karaṇa Gara', 'Sādhya · Gara'],
  },
  flags: ['kshaya:nakshatra:3', 'kshaya:tithi:17', 'vriddhi:nakshatra:2', 'vriddhi:nakshatra:25', 'vriddhi:tithi:28'],
}
/**
 * The Year fixture (IN-orrery §13; IR-PA3 §4.2, the T1-01 acceptance): Howrah at 2026-06-01 12:00 IST, inside the 2026
 * amānta year's Adhika Jyeṣṭha. PA3 reads no place, so its months are the unit tests' (computed at Delhi, the same
 * zone); the lines are the engine's (`yearLines` over `calendarYear` under the default settings, Lahiri; computed
 * 2026-12-12), longest form first. `]` from the instant lands on the next new moon, 2026-06-15 08:24 IST (Jyeṣṭha's
 * start); `[` from there on 2026-05-17 01:31 IST (Adhika Jyeṣṭha's).
 */
const YEAR = {
  place: 'Howrah',
  at: '2026-06-01T06:30:00Z',
  rows: ['Caitra', 'Vaiśākha', 'Adhika Jyeṣṭha', 'Jyeṣṭha', 'Āṣāḍha', 'Śrāvaṇa', 'Bhādrapada', 'Āśvina', 'Kārttika', 'Mārgaśīrṣa', 'Pauṣa', 'Māgha', 'Phālguna'],
  adhika: 2,
  status: 'adhika · 4.48 h before Mithuna',
  // the widest form is INSTRUMENTS T1-01's (`new moon 4.48 h before` / `Mithuna saṃkrānti`); the narrower ones drop words
  callout: /^(new moon )?4\.48 h before Mithuna( saṃkrānti)?$/,
  lines: {
    1: ['Amānta year 2026-03-19 to 2027-04-07 · 13 lunations', '2026-03-19 to 2027-04-07 · 13 lunations'],
    2: ['2026-06-01 12:00 IST · now · Adhika Jyeṣṭha · Sun Vṛṣabha 16°34′', '2026-06-01 12:00 IST · Adhika Jyeṣṭha · Sun Vṛṣabha 16°34′'],
    3: ['Adhika Jyeṣṭha: new moon 4.48 h (10.7′) before Mithuna saṃkrānti', 'Adhika Jyeṣṭha: new moon 4.48 h before Mithuna saṃkrānti', 'Adhika Jyeṣṭha 4.48 h before Mithuna', 'Adhika Jyeṣṭha'],
    4: ['No kṣaya month this year'],
  },
  flags: ['adhika:2'],
  // `]` and `[` land on new moons, each before the next sunrise: the day record's month (by its sunrise) is still the
  // month before, so line 2 says so and that row is marked `.day` (IN-orrery §13.4, §13.5)
  next: {
    at: '2026-06-15 08:24 IST',
    month: 3,
    name: 'Jyeṣṭha (day: Adhika Jyeṣṭha)',
    day: [2],
  },
  prev: {
    at: '2026-05-17 01:31 IST',
    month: 2,
    name: 'Adhika Jyeṣṭha (day: Vaiśākha)',
    day: [1],
  },
  // ← from `]`'s new moon: an hour before it, in the month before, the day's month by sunrise the same (no clause)
  hourBack: {
    at: '2026-06-15 07:24 IST',
    month: 2,
    name: 'Adhika Jyeṣṭha',
    day: [],
  },
  // a Metonic Adhika Jyeṣṭha year (review 1: 2018 lost Vaiśākha's label)
  also: '2018-06-01T06:30:00Z',
  // in 2018's last month at Howrah (Phālguna, from the new moon of 2019-03-06 21:33 IST; the year ends at the new moon of
  // 2019-04-05 14:20 IST)
  lastMonth: '2019-03-25T06:30:00Z',
  // 1982's kṣaya month, Pauṣa (Māgha omitted; month 10, from the new moon of 1983-01-14): under the unit tests' text
  // measure its label has no clear place at 1280 × 800 in Latin (IN-orrery §13.3's one Lahiri case), and line 5 then
  // names it in one of these forms, the dial's name in these words (C21)
  kshaya: {
    at: '1983-01-29T06:30:00Z',
    month: 10,
    line5: [
      'Not drawn, no clear place on the spiral: the label of Pauṣa kṣaya (Māgha omitted)',
      'Not drawn: the label of Pauṣa kṣaya (Māgha omitted)',
      'Not drawn: Pauṣa kṣaya label',
      'Not drawn: Pauṣa kṣaya',
    ],
    words: 'Not drawn on the spiral, no place clear of the other texts and strokes: the label of Pauṣa, the kṣaya month (two saṃkrāntis, Māgha omitted). The month table names every month',
  },
}
/** Dates at Howrah tried in order for an instant with no sunrise near an end (the S15-A5 layout reference). */
const CLEAR_DATES = ['2026-12-20', '2027-01-03', '2027-01-17', '2027-02-01', '2027-02-15']

/**
 * The kit's second chart in a fresh tab of its own (T-STATE's `second chart`; the kit's `stateHolds` reads its instant
 * and place exactly as the fixture gives them, so it is saved from the fixture's input through the app's API, as
 * karaka.mjs saves it, never typed into the form).
 */
async function secondChartTab(ctx) {
  const input = { ...JSON.parse(readFileSync(new URL('../../../fixtures/instrument-states.json', import.meta.url), 'utf8')).secondChart.input, name: SECOND }
  const err = await ctx.page.evaluate(async (inp) => {
    const api = window.jyotish
    if ((await api.listCharts()).value?.some((c) => c.name === inp.name)) return null
    const s = (await api.getSettings()).value
    const r = await api.computeChart({ input: inp, settings: s.calc })
    if (!r.ok) return r.error.message
    const t = r.value.time
    const resolved = { zone: t.zone, offsetMinutes: t.offsetMinutes ?? 0, offsetSource: t.offsetSource ?? 'iana', tzdataVersion: t.tzdataVersion, jdUt: t.jdUt, jdTt: t.jdTt, deltaTSeconds: t.deltaTSeconds ?? 0, jdConversion: t.jdConversion }
    const sv = await api.saveChart({ input: inp, resolved, settings: s.calc })
    return sv.ok ? null : sv.error.message
  }, input)
  ctx.check(err === null, `the second chart (instrument-states.json) saved as ${SECOND} (${err ?? 'ok'})`)
  // opened by the app's hook on the Pañcāṅga view, as karaka.mjs opens it (run S15-w4-fix1-r1: the palette offered no
  // option for the chart saved through the API, and its wait timed out)
  await freshTab(ctx, SECOND, { section: 'panchanga' })
}

/**
 * The words the app's live regions say from now on (each region's text each time it changes to words, so a cleared
 * region set again counts again), read by `heard`; a `listen` again starts a new list.
 */
const listen = (ctx) =>
  ctx.page.evaluate(() => {
    window.__s15Mo?.disconnect()
    window.__s15Heard = []
    const regions = [...document.querySelectorAll('.visually-hidden[aria-live="polite"]')]
    const was = new Map(regions.map((r) => [r, (r.textContent ?? '').trim()]))
    window.__s15Mo = new MutationObserver(() => {
      for (const r of regions) {
        const t = (r.textContent ?? '').trim()
        if (t === was.get(r)) continue
        was.set(r, t)
        if (t) window.__s15Heard.push(t)
      }
    })
    for (const r of regions) window.__s15Mo.observe(r, { childList: true, subtree: true, characterData: true })
  })
const heard = (ctx) => ctx.page.evaluate(() => window.__s15Heard ?? [])

/** The Pañcāṅga view of the showing tab, its Orrery audited. */
async function toPanchanga(ctx) {
  await ctx.openTab('Pañcāṅga')
  await ctx.page.locator(`${VIEW} ${CARD}`).waitFor()
  await settledFull(ctx)
}

/** Settled, and every request landed: no readout line pending. */
async function settledFull(ctx) {
  await settled(ctx, ID)
  await ctx.page.waitForFunction(
    (s) => {
      const svg = document.querySelector(s)
      const own = (t) =>
        [...t.childNodes]
          .filter((c) => c.nodeType === 3)
          .map((c) => c.textContent)
          .join('')
      return !!svg && ![...svg.querySelectorAll('text.orr-ro')].some((t) => /computing/.test(own(t)))
    },
    SVG,
    { timeout: 30_000 },
  )
  await settled(ctx, ID)
}

/**
 * The dial as drawn: the current cells (`data-limb`, `data-index`), the readout's lines (each text's own text nodes,
 * never its `<title>`), their places, the legend's places, the near words and their titles, the focus and link marks.
 */
function dialFacts(s) {
  const svg = document.querySelector(s)
  if (!svg) return null
  const own = (t) =>
    [...t.childNodes]
      .filter((c) => c.nodeType === 3)
      .map((c) => c.textContent)
      .join('')
  const titleOf = (t) => t.querySelector('title')?.textContent ?? t.getAttribute('title') ?? ''
  const cur = {}
  for (const el of svg.querySelectorAll('path.orr-cur[data-limb]')) cur[el.getAttribute('data-limb')] = Number(el.getAttribute('data-index'))
  const lines = {}
  const ys = {}
  for (const t of svg.querySelectorAll('text.orr-ro')) {
    const l = t.getAttribute('data-line')
    lines[l] = `${lines[l] ? `${lines[l]} ` : ''}${own(t)}`
    ys[l] = Number(t.getAttribute('y'))
  }
  const near = [...svg.querySelectorAll('text.orr-ro[data-near]')].map((t) => ({
    text: own(t),
    title: titleOf(t),
    line: t.getAttribute('data-line'),
  }))
  // line 3's flags as its texts name them (`kshaya:tithi:29`), sorted
  const flags = [...svg.querySelectorAll('text.orr-ro[data-line="3"][data-flag]')].flatMap((t) => t.getAttribute('data-flag').split(' ')).sort()
  const hit = svg.querySelector('[data-hit="dial"]')
  const hb = hit?.getBoundingClientRect()
  return {
    cur,
    lines,
    ys,
    legend: [...svg.querySelectorAll('text[data-role="legend"]')].map((t) => `${own(t)}@${t.getAttribute('y')}`),
    near,
    flags,
    label: hit?.getAttribute('aria-label') ?? null,
    centre: hb ? { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 } : null,
    janma: [...svg.querySelectorAll('path[data-janma]')].map((e) => ({
      i: Number(e.getAttribute('data-janma')),
      dashed: e.classList.contains('orr-jan-v'),
    })),
    // the Varies rules (W16): under each candidate's nakṣatra label (its index) and the legend's `janma` (`legend`)
    vy: [...svg.querySelectorAll('.orr-vy[data-vy]')].map((e) => e.getAttribute('data-vy')).sort(),
    lagna: svg.querySelectorAll('line.orr-lg:not(.orr-lg-g)').length,
    hands: svg.querySelectorAll('path.orr-hand-mo, path.orr-hand-su').length,
    sel: [...svg.querySelectorAll('[data-sel]')].map((e) => e.getAttribute('data-sel')),
    rv: [...svg.querySelectorAll('[data-rv]')].map((e) => e.getAttribute('data-rv')),
    w: Number(svg.getAttribute('width')),
    h: Number(svg.getAttribute('height')),
  }
}

/** The companion as drawn: the limb rows' elements and marks, the day scroll's reveal, the columns' boxes. */
function companionFacts(v) {
  const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
  if (!root) return null
  const rows = {}
  for (const r of root.querySelectorAll('.limb[data-limb]')) {
    const k = r.dataset.limb
    if (!rows[k] || r.classList.contains('rv'))
      rows[k] = {
        index: Number(r.dataset.index),
        rv: r.classList.contains('rv'),
        fx: r.classList.contains('fx'),
      }
  }
  const box = (el) => {
    const b = el?.getBoundingClientRect()
    return b
      ? {
          x: Math.round(b.x * 10) / 10,
          y: Math.round(b.y * 10) / 10,
          w: Math.round(b.width * 10) / 10,
          h: Math.round(b.height * 10) / 10,
        }
      : null
  }
  const frame = root.querySelector('[role="radiogroup"][aria-label="Pañcāṅga Orrery frame"] label.on')
  return {
    rows,
    scrollRv: [...root.querySelectorAll('.ds .seg-rv')].map((e) => e.getAttribute('data-rv')),
    card: box(root.querySelector('.pv-dial')),
    comp: box(root.querySelector('.pv-comp')),
    limbs: box(root.querySelector('.pv-limbs')),
    scroll: box(root.querySelector('.pv-scroll')),
    overflow: root.scrollWidth - root.clientWidth,
    today: root.querySelector('.pv-today')?.getAttribute('aria-pressed') ?? null,
    date: root.querySelector('#pv-date')?.value ?? null,
    frame: frame?.textContent?.trim() ?? null,
    withheld: !!root.querySelector(`[data-inst="orrery"] .inst-withheld, [data-inst="orrery"] [data-withheld]`),
    spoken: [...root.querySelectorAll('[data-inst="orrery"] .inst-spoken li')].map((l) => l.textContent),
    // the day scroll's now line's time (the view instant's) and the Play button's state
    scrollNow: root.querySelector('.pv-scroll svg.ds text.now-t')?.textContent ?? null,
    playing: root.querySelector('[data-inst="orrery"] .orr-play')?.getAttribute('aria-pressed') ?? null,
  }
}

const dial = (ctx) => ctx.page.evaluate(dialFacts, SVG)

/** The page's `Date.now` fixed at an instant, and now read again at once (the app reads it on a visibility change). */
async function freezeAt(ctx, iso) {
  await ctx.page.evaluate((ms) => {
    window.__e2eDateNow ??= Date.now
    Date.now = () => ms
    document.dispatchEvent(new Event('visibilitychange'))
  }, Date.parse(iso))
}

/** The page's own `Date.now` back, and now read again. */
async function unfreeze(ctx) {
  await ctx.page.evaluate(() => {
    if (window.__e2eDateNow) Date.now = window.__e2eDateNow
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

/**
 * T-EQ of line 3 at now (INSTRUMENTS-PORT §6.7 e2e: the kṣaya / vṛddhi flags = the engine's; review 2 of wave 4: the
 * state coverage's Day T-EQ compared the current cells only): the flags line 3's texts name (every form's, a count's
 * included: its `data-flag`) against PA2 asked of the engine at the card's instant and place, those still to come in
 * the classified cycles, as the 2025–2027 sweep reads them. The page's clock is held at the millisecond it reads, and
 * now read again, so the card's instant is that one; a clock that ran is let run again after. The place is the view's:
 * its picked place (the tab's store), else the home place, else the chart's birthplace.
 */
async function flagsEq(ctx, what) {
  const page = ctx.page
  await key(ctx, 'n')
  const ms = await page.evaluate(() => {
    window.__s15ClockRan = !window.__e2eDateNow || Date.now === window.__e2eDateNow
    window.__e2eDateNow ??= Date.now
    const at = Date.now()
    Date.now = () => at
    document.dispatchEvent(new Event('visibilitychange'))
    return at
  })
  try {
    await settledFull(ctx)
    const d = await dial(ctx)
    const want = await page.evaluate(
      async ([at, v]) => {
        const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
        const tab = /(tab-\d+)/.exec(root?.closest('.tab-panel')?.id ?? '')?.[1] ?? null
        const api = window.jyotish
        const settings = (await api.getSettings()).value
        let place = tab ? (JSON.parse(sessionStorage.getItem(`jyotish.ui.panchanga.v1.${tab}`) ?? 'null')?.place ?? null) : null
        let from = 'picked'
        if (!place && settings.display.home.place) [place, from] = [settings.display.home.place, 'home']
        if (!place) {
          // the tab's drawn name: its accessible name adds `, birth time unknown` (or the accuracy) to it
          const name = document.querySelector('[role="tablist"][aria-label="Open charts"] [role="tab"][aria-selected="true"] .tab-name')?.textContent ?? null
          const saved = (await api.listCharts()).value.find((c) => c.name === name)
          place = saved ? ((await api.loadChart(saved.id)).value?.input.place ?? null) : null
          from = 'birthplace'
        }
        if (!place) return null
        const t = at / 86_400_000 + 2440587.5
        const r = await api.panchangaCycle({ place, settings: settings.calc, jdUt: t })
        if (!r.ok) return null
        const out = []
        for (const kind of ['kshaya', 'vriddhi'])
          for (const limb of ['tithi', 'nakshatra', 'yoga']) if (r.value[limb].classified) for (const e of r.value[limb].elements) if (e[kind] && e.end > t) out.push(`${kind}:${limb}:${e.index}`)
        return { flags: out.sort(), place: `${place.name ?? ''} (${from})` }
      },
      [ms, VIEW],
    )
    const now = / now /.test(` ${d.lines['1'] ?? ''} `)
    ctx.check(
      now && !!want && JSON.stringify(d.flags) === JSON.stringify(want.flags),
      `${what}: T-EQ line 3 names exactly the engine's flags still to come at the card's instant (${now ? 'now' : `not now: “${d.lines['1']}”`}, ${new Date(ms).toISOString()}, ${want?.place ?? 'no place read'}: drawn ${d.flags.join(' ') || 'none'}, engine ${want ? want.flags.join(' ') || 'none' : 'not computed'})`,
    )
  } finally {
    await page.evaluate(() => {
      if (window.__s15ClockRan) {
        Date.now = window.__e2eDateNow
        document.dispatchEvent(new Event('visibilitychange'))
      }
    })
    await settledFull(ctx)
  }
}

/** A fixture's lines against the dial's: each drawn line one of its forms (line 4 empty is ''); the misses named. */
const linesDiffer = (want, got) =>
  Object.entries(want)
    .filter(([l, forms]) => !forms.includes(got[l] ?? ''))
    .map(([l, forms]) => `line ${l} “${got[l] ?? ''}”, want one of “${forms.join('” | “')}”`)
const companion = (ctx) => ctx.page.evaluate(companionFacts, VIEW)

/** Focus the dial (its one Tab stop) and press a key. */
async function key(ctx, k) {
  await ctx.page.locator(`${SVG} [data-hit="dial"]`).focus()
  await ctx.page.keyboard.press(k)
  await settledFull(ctx)
}

/**
 * The inspector at a focus for the noon scan (IK.md §16 T-STATE: its rows are scanned, never its empty panel; review 2
 * of wave 4). The Pañcāṅga view takes no focus of its own (the head names no instrument's selection: requested of U3,
 * IN-orrery §11), and the tab's focus is kept across its views, so the Moon is selected in the Overview's Grahas table
 * (unless it is already: a press would let it go) and the view shown again; its inspector is then the Moon's rows, the
 * ones the birth time moves, above the Orrery's three sections. In the Day the current tithi's cell is selected too
 * (C70), so the `Selected cell` section holds a cell and its span.
 */
async function insFocus(ctx) {
  const page = ctx.page
  await ctx.openTab('Overview')
  const mo = page.locator('.tab-panel:not([style*="none"]) .view-overview table.planets button.row-btn[data-graha="Mo"]').first()
  if ((await mo.getAttribute('aria-pressed')) !== 'true') await mo.click()
  await toPanchanga(ctx)
  const day = (await scopeOf(ctx)) === 'Day'
  if (day && !(await page.locator(`${VIEW} .limb.sel`).count())) {
    const ti = (await dial(ctx)).cur.tithi
    await page.locator(`${VIEW} ${SVG} [data-hit="tithi"][data-index="${ti}"]`).click()
    await settled(ctx, ID)
  }
  const f = await page.evaluate(() => {
    const ins = [...document.querySelectorAll('aside.inspector')].find((e) => e.getClientRects().length > 0)
    return {
      head: ins?.querySelector('.ins-h .v')?.textContent?.trim() ?? null,
      clear: !!ins?.querySelector('.ins-clear'),
      sel: ins?.querySelector('[data-sec="orrery.sel"] li')?.textContent?.trim() ?? null,
    }
  })
  ctx.check(
    f.head === 'Graha' && f.clear && (!day || (!!f.sel && !f.sel.startsWith('None'))),
    `the noon scan's inspector focus: the Moon (head “${f.head}”, Clear ${f.clear ? 'drawn' : 'not drawn'})${day ? `, the current tithi's cell selected (“${f.sel}”)` : ''}`,
  )
}

/** The noon scan's inspector focus let go (`insFocus`): the Orrery's selected cell (Escape on the dial), then the Moon. */
async function insLetGo(ctx) {
  if (await ctx.page.locator(`${VIEW} .limb.sel`).count()) await key(ctx, 'Escape')
  const clear = ctx.page.locator('aside.inspector .ins-clear')
  if (await clear.count()) await clear.first().click()
}

/** Press a key on the dial without focusing it first; whether the dial still holds the focus after it (T-A11Y). */
async function keyKept(ctx, k) {
  await ctx.page.keyboard.press(k)
  await settledFull(ctx)
  return ctx.page.evaluate((s) => document.activeElement === document.querySelector(`${s} [data-hit="dial"]`), SVG)
}

/** The app's live region's words (state.tsx announce). */
const liveText = (ctx) => ctx.page.evaluate(() => document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')?.textContent?.trim() ?? '')

/**
 * What the live region says once it has changed from `was` to words starting `want` (it is debounced 250 ms and cleared
 * a frame before it is set: state.tsx announce), or what it says after 3 s.
 */
async function liveSaid(ctx, was, want) {
  await ctx.page
    .waitForFunction(
      ([w, x]) => {
        const t = document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')?.textContent?.trim() ?? ''
        return t !== w && t.startsWith(x)
      },
      [was, want],
      { timeout: 3000 },
    )
    .catch(() => null)
  return liveText(ctx)
}

/** Line 1's instant (`YYYY-MM-DD HH:MM` and its zone, the words before the first ` · `). */
const instantOf = (line1) => (line1 ?? '').split(' · ')[0]

/** The card's two rules (Orrery.tsx RULE_* and YEAR_RULE_*): the whole `what`, its short form and its source. */
const DAY_RULE = { what: 'Tithi E/12° · Karaṇa E/6° · Yoga (Sun + Moon)/13°20′ · whole parts · udaya rule', short: 'udaya rule', source: 'panchanga section 9.3' }
const YEAR_RULE = { what: 'Amānta month: new moon to new moon · saṃkrāntis: adhika 0, kṣaya 2', short: 'amānta rule', source: 'panchanga section 12.2' }

/**
 * In the page: the rule line's rung as drawn on the view's card (the kit's `ruleLadder`), for `rule`: `what`, the drawn
 * words from `Rule`; `title`, the what box's title (the whole rule, then `; tags: ` and the tags the rung moved there);
 * `tags`, the tags drawn; and `fit`, the px each rung C72 ranks above it would leave to spare in the what box (negative:
 * its words overrun the box the line gives them): `drawn`, the words drawn; `cited`, `Rule · <what> · <source>`, and
 * `long`, `Rule · <what>`, each with every tag moved to the title. The two rungs are laid in the line in this task and
 * put back before any frame (the tags taken out, the drawn words replaced), so no paint shows them and no observer
 * sees them; a what box is as wide as its words where they fit (IK.md §11), so their spare is then the free space before
 * the checks. Null when no line is rendered.
 */
function ruleRungIn([v, rule]) {
  const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
  const line = root?.querySelector('[data-inst="orrery"] .inst-rule')
  const what = line?.querySelector(':scope > .inst-rl-what')
  const shown = what?.querySelector(':scope > [aria-hidden="true"]')
  if (!line || !what || !shown) return null
  const px = (x) => parseFloat(x) || 0
  const checks = line.querySelector(':scope > .inst-rl-checks')
  // the words' overrun of the box (negative), else with `free` the free space between the box and the checks
  const spare = (words, free) => {
    const s = getComputedStyle(what)
    const box = what.getBoundingClientRect()
    const over = words.getBoundingClientRect().width - (box.width - px(s.paddingLeft) - px(s.paddingRight) - px(s.borderLeftWidth) - px(s.borderRightWidth))
    if (over > 0.01) return -over
    // (the last item laid before the checks: the what box, or a Badge, which no rung moves)
    const prev = [...line.children].filter((e) => e !== checks && !e.classList.contains('visually-hidden')).at(-1)
    return free && checks && prev ? checks.getBoundingClientRect().left - prev.getBoundingClientRect().right - px(getComputedStyle(prev).marginRight) - px(getComputedStyle(line).columnGap) : 0
  }
  const tags = [...line.querySelectorAll(':scope > :is(.inst-tag, .inst-rl-badge)')]
  const out = { what: shown.textContent ?? '', title: what.getAttribute('title'), tags: tags.length, fit: { drawn: spare(shown, false) } }
  const moving = [...line.querySelectorAll(':scope > .inst-tag')].map((t) => [t, t.nextSibling])
  const probe = (words) => {
    const p = shown.cloneNode(false)
    p.append(shown.querySelector('.inst-rl-k').cloneNode(true), ` · ${words}`)
    shown.replaceWith(p)
    const at = spare(p, true)
    p.replaceWith(shown)
    return at
  }
  for (const [t] of moving) t.remove()
  out.fit.cited = probe(`${rule.what} · ${rule.source}`)
  out.fit.long = probe(rule.what)
  for (const [t, next] of moving.reverse()) line.insertBefore(t, next && next.parentNode === line ? next : null)
  return out
}
const ruleRung = (ctx, rule) => ctx.page.evaluate(ruleRungIn, [VIEW, rule])

/**
 * Where a drawn rung breaks SCOPE C72's give-way order for `rule` as the kit's ladder reads it (IK.md §11: the checks
 * fold to a count, the tags shorten and move to the title, the source moves to the title, the what shortens; once the
 * source is in the title, the tags it outranked are drawn again where they fit beside `Rule · <what>`), or null: at
 * rest the line names its rule, never `Rule` alone, and its words fit their box; what it leaves out is in the what box's
 * title, the whole rule, then the tags it moved; the source leaves only where `Rule · <what> · <source>` does not fit with
 * every tag moved, and the short what is drawn only where `Rule · <what>` does not fit so either. 1 px is the kit's
 * measure (kit/measure) against the line's layout.
 */
function ruleRungProblem(r, rule) {
  if (!r) return 'no rule line'
  const cited = `Rule · ${rule.what} · ${rule.source}`
  const long = `Rule · ${rule.what}`
  const f = (x) => `${x.toFixed(1)} px`
  if (![cited, long, `Rule · ${rule.short}`].includes(r.what)) return `it reads “${r.what}”, no rung that names the rule`
  if (r.fit.drawn < -1) return `its words overrun their box by ${f(-r.fit.drawn)}`
  if (r.what !== cited && !(r.title === cited || (r.title ?? '').startsWith(`${cited}; tags: `))) return `its title “${r.title}” is not the whole rule with the tags it moved`
  if (r.what !== cited && r.fit.cited > 1) return `the source in the title, though “${cited}” fits with every tag moved (${f(r.fit.cited)} to spare)`
  if (r.what === `Rule · ${rule.short}` && r.fit.long > 1) return `the short what drawn, though “${long}” fits with every tag moved (${f(r.fit.long)} to spare)`
  return null
}

/** The rung's reading in words: its tags drawn, and what the rungs above it would leave (C72's order, `ruleRungProblem`). */
const rungWords = (r) => (r ? `${r.tags} tag(s) drawn; to spare: drawn ${r.fit.drawn.toFixed(1)}, whole citation ${r.fit.cited.toFixed(1)}, ${'`Rule · <what>`'} ${r.fit.long.toFixed(1)} px, the tags moved` : 'no line')
/**
 * In the page: the Pañcāṅga head's vāra line (IN-orrery §1 (3)): its rung, its first item's words (`name`), each
 * separator's gaps (`seps`: the word before it to its dot's box, and its dot's box to the word after it; the dot is
 * centred in its separator's box) and the place's words' left edge (`place`). Null with no vāra line.
 */
function varaFacts(v) {
  const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
  const vara = root?.querySelector('.pv-head .vara')
  if (!vara) return null
  const its = [...vara.querySelectorAll('.vi')]
  // an item's words (its separator aside): their left and right edges
  const words = (it) => {
    const rg = document.createRange()
    rg.selectNodeContents(it)
    const sep = it.querySelector(':scope > .vsep')
    if (sep) rg.setStartAfter(sep)
    const rs = [...rg.getClientRects()].filter((r) => r.width > 0)
    return { left: Math.min(...rs.map((r) => r.left)), right: Math.max(...rs.map((r) => r.right)) }
  }
  const dot = (it) => {
    const t = it.querySelector(':scope > .vsep')?.firstChild
    if (!t) return null
    const rg = document.createRange()
    rg.setStart(t, t.nodeValue.indexOf('·'))
    rg.setEnd(t, t.nodeValue.indexOf('·') + 1)
    return rg.getBoundingClientRect()
  }
  const seps = its.slice(1).map((it, k) => {
    const d = dot(it)
    return d ? [d.left - words(its[k]).right, words(it).left - d.right] : null
  })
  return { rung: vara.getAttribute('data-rung'), items: its.length, name: its[0]?.querySelector('.vn')?.textContent ?? '', seps, place: its[1] ? words(its[1]).left : null }
}

/**
 * Where the vāra line's separators break IN-orrery §1 (3), or null: one line (not the wrapped rung) of three items,
 * each dot midway between its words (within 0.5 px), the place's separator no narrower than the sunrise's.
 */
function varaProblem(x) {
  if (!x || x.rung === '2' || x.items !== 3 || x.seps.some((g) => g === null)) return `rung ${x?.rung ?? 'none'}, ${x?.items ?? 0} items`
  const off = x.seps.findIndex(([a, b]) => Math.abs(a - b) > 0.5)
  if (off >= 0) return `separator ${off + 1}'s dot ${x.seps[off][0].toFixed(2)} px after its word and ${x.seps[off][1].toFixed(2)} px before the next`
  if (x.seps[0][0] < x.seps[1][0] - 0.5) return `the place's separator narrower than the sunrise's`
  return null
}

/** The vāra line's gaps in words, per separator: word to dot / dot to word. */
const varaWords = (x) => (x ? `${x.name}: ${x.seps.map((g) => (g ? `${g[0].toFixed(2)} / ${g[1].toFixed(2)}` : 'no dot')).join(', ')} px` : 'no vāra line')

/** A civil date `d` moved `n` days. */
const daysOn = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

/** The frame shown: Sky or Sun, set by the Segmented control where it is not. */
async function toFrame(ctx, f) {
  if ((await companion(ctx)).frame === f) return
  await ctx.page.locator(`${CARD} [role="radiogroup"][aria-label="Pañcāṅga Orrery frame"] label`, { hasText: new RegExp(`^${f}$`) }).click()
  await ctx.page.waitForFunction(
    ([v, f]) =>
      [...document.querySelectorAll(v)]
        .find((r) => r.getClientRects().length > 0)
        ?.querySelector('[aria-label="Pañcāṅga Orrery frame"] label.on')
        ?.textContent?.trim() === f,
    [VIEW, f],
  )
  await ctx.page.waitForTimeout(700)
  await settledFull(ctx)
}

/** The scope shown by the Segmented control: Day or Year (null with no card). */
const scopeOf = (ctx) =>
  ctx.page.evaluate(
    (v) =>
      [...document.querySelectorAll(v)]
        .find((r) => r.getClientRects().length > 0)
        ?.querySelector('[role="radiogroup"][aria-label="Pañcāṅga Orrery scope"] label.on')
        ?.textContent?.trim() ?? null,
    VIEW,
  )

/** The scope Day or Year, set by the Segmented control where it is not; in Year, once the month table has its rows. */
async function toScope(ctx, s) {
  if ((await scopeOf(ctx)) !== s) {
    await ctx.page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Pañcāṅga Orrery scope"] label`, { hasText: new RegExp(`^${s}$`) }).click()
    await ctx.page.waitForFunction(
      ([v, s]) =>
        [...document.querySelectorAll(v)]
          .find((r) => r.getClientRects().length > 0)
          ?.querySelector('[aria-label="Pañcāṅga Orrery scope"] label.on')
          ?.textContent?.trim() === s,
      [VIEW, s],
    )
  }
  await settledFull(ctx)
  if (s === 'Year') await yearSettled(ctx)
}

/** The Year scope landed: the month table has its rows and the spiral its runs. */
async function yearSettled(ctx) {
  await ctx.page.waitForFunction(
    ([v, s]) => !![...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)?.querySelector('.orr-yt tr[data-month]') && !!document.querySelector(`${s} path.orr-yr-sp[data-month]`),
    [VIEW, SVG],
    { timeout: 30_000 },
  )
  await settledFull(ctx)
}

/**
 * The Year scope as drawn and as tabled (IN-orrery §13): the scope shown, the spiral's runs, adhika strokes, spokes,
 * new moons and instant, each month's label and callout (its texts joined), the washes (`data-sel`: the focus's and
 * the REVEAL's), the month table's rows (name, status; `.cur`, `.rv`, `.fx`), and whether the table stands before the
 * day scroll.
 */
function yearFacts([s, v]) {
  const svg = document.querySelector(s)
  const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
  if (!svg || !root) return null
  const own = (t) =>
    [...t.childNodes]
      .filter((c) => c.nodeType === 3)
      .map((c) => c.textContent)
      .join('')
  const months = (sel) => [...svg.querySelectorAll(sel)].map((e) => Number(e.getAttribute('data-month')))
  const textsBy = (sel) => {
    const out = {}
    for (const t of svg.querySelectorAll(sel)) {
      const i = t.getAttribute('data-month')
      out[i] = out[i] ? `${out[i]} ${own(t)}` : own(t)
    }
    return out
  }
  const rows = [...root.querySelectorAll('.orr-yt tr[data-month]')]
  const marked = (c) => rows.filter((r) => r.classList.contains(c)).map((r) => Number(r.dataset.month))
  const table = root.querySelector('.orr-yt')?.getBoundingClientRect()
  const scroll = root.querySelector('.pv-scroll')?.getBoundingClientRect()
  const frame = root.querySelector('[aria-label="Pañcāṅga Orrery frame"]')
  // a length of a background layer's size (`100%`, `calc(100% - 6px)`, `12px`) in a box w px wide
  const len = (v, w) => {
    const c = /^calc\(100% - ([\d.]+)px\)/.exec(v)
    if (c) return w - Number(c[1])
    const p = /^([\d.]+)%/.exec(v)
    return p ? (w * Number(p[1])) / 100 : parseFloat(v)
  }
  // the ends of a line a row draws as its cells' background layer k: from the first cell's start to the last cell's end
  const cellLine = (r, k) => {
    const cells = [...r.children]
    const end = (c, right) => {
      const cs = getComputedStyle(c)
      const at = (v) => {
        const l = v.split(',')
        return (l[k] ?? l[0]).trim()
      }
      const b = c.getBoundingClientRect()
      const x0 = b.left + parseFloat(at(cs.backgroundPositionX))
      return right ? x0 + len(at(cs.backgroundSize), b.width) : x0
    }
    return [end(cells[0], false), end(cells[cells.length - 1], true)].map((x) => Math.round(x * 10) / 10)
  }
  // the current month's frame (IN-orrery §13.5): its lines (its cells' two background layers, and any horizontal inset
  // box-shadow of the row, which spans the row's bleed), the ends of its top and foot lines, the ends of a body rule
  // (a row neither current nor after it), and whether the row carries the 2 px focus or REVEAL rule (review 3: the
  // frame, a row box-shadow, ran 6 px past every rule at both ends)
  const frameOf = (r) => {
    if (!r) return null
    const sh = getComputedStyle(r).boxShadow
    const rowLines = (sh.match(/0px -?1px 0px 0px inset/g) ?? []).length
    const layers = (getComputedStyle(r.children[0]).backgroundImage.match(/linear-gradient/g) ?? []).length
    const rb = r.getBoundingClientRect()
    const box = [Math.round(rb.left * 10) / 10, Math.round(rb.right * 10) / 10]
    const i = rows.indexOf(r)
    const ruled = rows.find((q, j) => j > 0 && q !== r && j !== i + 1)
    return {
      lines: rowLines + layers,
      top: rowLines ? box : cellLine(r, 0),
      foot: rowLines ? box : cellLine(r, 1),
      rule: ruled ? cellLine(ruled, 0) : null,
      bar: /2px 0px 0px 0px inset/.test(sh),
    }
  }
  // where an element's first glyph starts: its text, not its box (a cell's box starts in the table's 6 px bleed)
  const glyphX = (e) => {
    if (!e) return NaN
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
    let n = w.nextNode()
    while (n && !n.textContent.trim()) n = w.nextNode()
    if (!n) return NaN
    const i = n.textContent.search(/\S/)
    const range = document.createRange()
    range.setStart(n, i)
    range.setEnd(n, i + 1)
    return range.getBoundingClientRect().left
  }
  return {
    scope: root.querySelector('[role="radiogroup"][aria-label="Pañcāṅga Orrery scope"] label.on')?.textContent?.trim() ?? null,
    // the frame control: shown and live, kept in place disabled (Year), or absent
    frameControl: !frame ? 'absent' : frame.closest('fieldset')?.disabled ? 'disabled' : 'live',
    scopeX: root.querySelector('[role="radiogroup"][aria-label="Pañcāṅga Orrery scope"]')?.getBoundingClientRect().x ?? null,
    arrows: [...svg.querySelectorAll('text')].some((t) => (t.textContent ?? '').includes('\u2192')) || (root.querySelector('.orr-yt')?.textContent ?? '').includes('\u2192'),
    caption: root.querySelector('.orr-yt-c')?.textContent?.trim() ?? null,
    // where the caption's, the header's and the first name's text start (one inset, IN-orrery §13.5)
    insets: ['.orr-yt-c', '.orr-yt thead th', '.orr-yt tbody th > span'].map((q) => Math.round(glyphX(root.querySelector(q)) * 10) / 10),
    // the None tokens' titles: each row's Saṃkrānti cell and Status cell
    none: rows.map((r) => [...r.querySelectorAll('td')].slice(1).map((c) => c.querySelector(':scope > span.t3[title]')?.getAttribute('title') ?? null)),
    runs: months('path.orr-yr-sp[data-month]'),
    adhika: [...new Set(months('path.orr-yr-ad[data-month]'))],
    spokes: svg.querySelectorAll('path.orr-yr-spk').length,
    newMoons: svg.querySelectorAll('circle.orr-yr-nm[data-jd]').length,
    instant: svg.querySelectorAll('circle.orr-yr-vi[data-jd]').length,
    hands: svg.querySelectorAll('path.orr-hand-mo, path.orr-hand-su').length,
    labels: textsBy('text[data-role="yr-label"][data-month]'),
    callouts: textsBy('text[data-callout][data-month]'),
    sel: [...svg.querySelectorAll('.orr-yr-sel[data-sel]')].map((e) => Number(e.getAttribute('data-sel'))),
    rv: [...svg.querySelectorAll('.orr-yr-rv[data-sel]')].map((e) => Number(e.getAttribute('data-sel'))),
    rows: rows.map((r) => r.querySelector('th > span')?.textContent?.trim() ?? ''),
    status: rows.map((r) => r.querySelector('td:last-child')?.textContent?.replace(/\s+/g, ' ').trim() ?? ''),
    cur: marked('cur'),
    curFrame: frameOf(rows.find((r) => r.classList.contains('cur'))),
    day: marked('day'),
    rowRv: marked('rv'),
    rowFx: marked('fx'),
    tableFirst: !!table && (!scroll || table.bottom <= scroll.top),
    // the frame control's radios checked (none in Year: IN-orrery §13.1; review 2: Sky read as checked)
    frameChecked: frame ? frame.querySelectorAll('input[type="radio"]:checked').length : null,
    // the washes' stroke widths: the focus's two 1 px edges against the REVEAL's 7 px wash (form, not tint alone)
    washW: Object.fromEntries(['sel', 'rv'].map((c) => [c, [...new Set([...svg.querySelectorAll(`.orr-yr-${c}[data-sel]`)].map((e) => getComputedStyle(e).strokeWidth))]])),
    // the status's term and its tag, in the label script (review 2: a Latin `adhika` beside Devanagari names)
    terms: rows.map((r) => {
      const t = r.querySelector('td:last-child .orr-yt-nw > span[lang]')
      return t ? `${t.textContent}@${t.getAttribute('lang')}` : null
    }),
  }
}
const year = (ctx) => ctx.page.evaluate(yearFacts, [SVG, VIEW])

/**
 * The Year's texts across a saṃkrānti spoke (IN-orrery §13.3; C41): each month label and callout (its texts' union box)
 * with the spokes its box meets, a callout's own spoke (the saṃkrānti it names) left out; whether a knock-out chip
 * holds the box (so no spoke's ink crosses it); the spokes as drawn (one segment each); and the kṣaya month's titles.
 */
function yearSpokeFacts([s, v, ks]) {
  const svg = document.querySelector(s)
  const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
  if (!svg || !root) return null
  const o = svg.getBoundingClientRect()
  const spokes = [...svg.querySelectorAll('path.orr-yr-spk')].map((p) => {
    const n = (p.getAttribute('d') ?? '').match(/-?[\d.]+/g)?.map(Number) ?? []
    return { s: Number(p.getAttribute('data-spoke')), moves: ((p.getAttribute('d') ?? '').match(/M/g) ?? []).length, a: [n[0], n[1]], b: [n[2], n[3]] }
  })
  const chips = [...svg.querySelectorAll('rect.orr-yr-ko')].map((r) => ({ x0: +r.getAttribute('x'), y0: +r.getAttribute('y'), x1: +r.getAttribute('x') + +r.getAttribute('width'), y1: +r.getAttribute('y') + +r.getAttribute('height') }))
  const meets = (a, b, q) => {
    // a segment against a box: either end inside, or a crossing of one of its four sides
    const inside = (p) => p[0] >= q.x0 && p[0] <= q.x1 && p[1] >= q.y0 && p[1] <= q.y1
    if (inside(a) || inside(b)) return true
    const cross = (p, r, u, w) => {
      const d = (r[0] - p[0]) * (w[1] - u[1]) - (r[1] - p[1]) * (w[0] - u[0])
      if (d === 0) return false
      const t = ((u[0] - p[0]) * (w[1] - u[1]) - (u[1] - p[1]) * (w[0] - u[0])) / d
      const k = ((u[0] - p[0]) * (r[1] - p[1]) - (u[1] - p[1]) * (r[0] - p[0])) / d
      return t >= 0 && t <= 1 && k >= 0 && k <= 1
    }
    const c = [
      [q.x0, q.y0],
      [q.x1, q.y0],
      [q.x1, q.y1],
      [q.x0, q.y1],
    ]
    return c.some((p, i) => cross(a, b, p, c[(i + 1) % 4]))
  }
  const groups = new Map()
  for (const t of svg.querySelectorAll('text[data-role="yr-label"][data-month], text[data-callout][data-month]')) {
    const callout = t.hasAttribute('data-callout')
    const k = `${callout ? 'callout' : 'label'}:${t.getAttribute('data-month')}`
    const b = t.getBBox()
    const g = groups.get(k) ?? { k, own: callout ? Number(t.getAttribute('data-callout')) : null, text: [], box: { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity } }
    // the drawn words only (a text's title is a child of it)
    g.text.push([...t.childNodes].filter((c) => c.nodeName !== 'title').map((c) => c.textContent).join(''))
    g.box = { x0: Math.min(g.box.x0, b.x), y0: Math.min(g.box.y0, b.y), x1: Math.max(g.box.x1, b.x + b.width), y1: Math.max(g.box.y1, b.y + b.height) }
    groups.set(k, g)
  }
  const across = [...groups.values()].flatMap((g) => {
    const hit = spokes.filter((p) => p.s !== g.own && meets(p.a, p.b, g.box)).map((p) => p.s)
    return hit.length ? [{ k: g.k, text: g.text.join(' '), spokes: hit, chipped: chips.some((c) => c.x0 <= g.box.x0 && c.y0 <= g.box.y0 && c.x1 >= g.box.x1 && c.y1 >= g.box.y1) }] : []
  })
  // each spoke's pieces left in view by the chips (label and callout chips and the bridges): one shorter than 8 px (the
  // layout's STUB) between two chips, or a chip and the spoke's end, reads as a stray tick (review 1 of wave 3: 1982 at
  // 1280 × 800, 3.75 px of the Meṣa spoke between `Phālguna`'s chip and a callout's)
  const covers = [...chips, ...[...svg.querySelectorAll('rect.orr-yr-br')].map((r) => ({ x0: +r.getAttribute('x'), y0: +r.getAttribute('y'), x1: +r.getAttribute('x') + +r.getAttribute('width'), y1: +r.getAttribute('y') + +r.getAttribute('height') }))]
  const stubs = spokes.flatMap((p) => {
    const len = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1])
    // the spoke sampled every 0.05 px: the runs outside every chip
    const out = []
    let run = null
    for (let k = 0, n = Math.ceil(len / 0.05); k <= n; k++) {
      const t = k / n
      const q = [p.a[0] + t * (p.b[0] - p.a[0]), p.a[1] + t * (p.b[1] - p.a[1])]
      const hid = covers.some((c) => q[0] >= c.x0 && q[0] <= c.x1 && q[1] >= c.y0 && q[1] <= c.y1)
      if (!hid) run = run ? [run[0], t] : [t, t]
      if ((hid || k === n) && run) {
        out.push((run[1] - run[0]) * len)
        run = null
      }
    }
    return out.length > 1 || (out.length === 1 && out[0] < len - 0.1) ? out.filter((l) => l < 8).map((l) => `spoke ${p.s}: ${l.toFixed(2)} px`) : []
  })
  const titleOf = (e) => e?.querySelector(':scope > title')?.textContent ?? e?.getAttribute('title') ?? null
  const ksRow = [...root.querySelectorAll('.orr-yt tr[data-month]')].find((r) => Number(r.dataset.month) === ks)
  const box = root.querySelector('.orr-yt-b')
  return {
    spokes: spokes.map((p) => p.moves),
    chips: chips.length,
    stubs,
    texts: groups.size,
    across,
    ksTitles: [
      ['label', titleOf(svg.querySelector(`text[data-role="yr-label"][data-month="${ks}"]`))],
      ['callout', titleOf(svg.querySelector(`text[data-callout][data-month="${ks}"]`))],
      ['run', titleOf(svg.querySelector(`path.orr-yr-sp[data-month="${ks}"]`))],
      ['table status', ksRow?.querySelector('td:last-child')?.getAttribute('title') ?? null],
    ],
    box: box ? { h: Math.round(box.getBoundingClientRect().height * 10) / 10, min: parseFloat(getComputedStyle(box).minHeight) } : null,
    origin: [o.x, o.y],
  }
}
/** The current month's frame lines end where the body rules do, within 0.5 px at each end (IN-orrery §13.5). */
const frameOnRules = (f) => !!f?.rule && [f.top, f.foot].every((l) => Math.abs(l[0] - f.rule[0]) <= 0.5 && Math.abs(l[1] - f.rule[1]) <= 0.5)
const frameWords = (f) =>
  f ? `the current month's frame lines from x ${f.top.join(' to ')} and ${f.foot.join(' to ')}, the body rules from x ${f.rule?.join(' to ') ?? 'none'} (review 3: the frame ran 6 px past the rules at both ends)` : 'no current month row'

/**
 * The current month's frame as drawn (IN-orrery §13.5): its top and foot lines read from device pixels along the body
 * rules' span, each the pixel row near the row's edge whose commonest colour is not the panel's, and the breaks in each
 * (CSS px, two device pixels or more off that colour). The computed layers say where each cell's line should end, not
 * what is painted (run S15-year-fix3-r1: at 1440 both lines broke for 11 px between the Māsa and the New moon cell,
 * every computed end on the rules). Null where the row, a line or the rules are not found.
 */
async function frameDrawn(ctx) {
  const row = ctx.page.locator(`${VIEW} .orr-yt tr.cur`).first()
  if ((await row.count()) === 0) return null
  // (the row scrolled into view for the capture, and the workspace put back where it stood for the steps after)
  const ws = ctx.page.locator('.workspace')
  const was = await ws.evaluate((e) => e.scrollTop)
  await row.scrollIntoViewIfNeeded()
  const rule = (await year(ctx)).curFrame?.rule
  const b = await row.boundingBox()
  const clip = b && { x: Math.floor(b.x), y: Math.floor(b.y) - 2, width: Math.ceil(b.x + b.width) - Math.floor(b.x), height: Math.ceil(b.y + b.height) - Math.floor(b.y) + 4 }
  const png = rule && clip ? await ctx.page.screenshot({ clip }) : null
  await ws.evaluate((e, t) => e.scrollTo(0, t), was)
  if (!png) return null
  const img = decodePng(png)
  const k = img.w / clip.width
  const [x0, x1] = rule.map((x) => Math.round((x - clip.x) * k))
  const near = (a, c) => Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) + Math.abs(a[2] - c[2]) <= 48
  const mode = (y) => {
    const m = new Map()
    for (let x = x0; x < x1; x++) {
      const p = img.px(x, y).join()
      m.set(p, (m.get(p) ?? 0) + 1)
    }
    return [...m].sort((p, q) => q[1] - p[1])[0][0].split(',').map(Number)
  }
  const surf = mode(Math.round((b.y + b.height / 2 - clip.y) * k))
  // a line's pixel rows: the top line's just under the row's top edge, the foot's just over its foot (the header's rule
  // above a first row stands over the edge, outside these)
  const line = (edge, below) => {
    const e = Math.round((edge - clip.y) * k)
    const ys = []
    for (let y = Math.max(0, below ? e - 1 : e - 3); y <= Math.min(img.h - 1, below ? e + 2 : e); y++) ys.push(y)
    let best = null
    for (const y of ys) {
      const c = mode(y)
      if (near(c, surf)) continue
      let on = 0
      for (let x = x0; x < x1; x++) if (near(img.px(x, y), c)) on++
      if (!best || on > best.on) best = { y, c, on }
    }
    if (!best) return null
    const breaks = []
    let from = null
    for (let x = x0; x <= x1; x++) {
      const off = x < x1 && !near(img.px(x, best.y), best.c)
      if (off && from === null) from = x
      if (!off && from !== null) {
        if (x - from >= 2) breaks.push([from, x].map((v) => Math.round((clip.x + v / k) * 10) / 10))
        from = null
      }
    }
    return breaks
  }
  const top = line(b.y, true)
  const foot = line(b.y + b.height, false)
  return top && foot ? { top, foot, rule } : null
}
const drawnWords = (d) =>
  d ? `the frame's lines as drawn unbroken from x ${d.rule.join(' to ')} (breaks: top ${d.top.map((g) => g.join('–')).join(', ') || 'none'}, foot ${d.foot.map((g) => g.join('–')).join(', ') || 'none'}; run S15-year-fix3-r1: 11 px out between the first two cells at 1440)` : `the frame's lines not found in the pixels`

/**
 * The month table's lines (IN-orrery §13.5): each ordinary row's cells one line high (content within 1.3 line heights;
 * where `wide` is false, the row whose date carries its year may take two), no date, time or status part broken across
 * two lines (review 2: at 1280 every row wrapped, `12-` / `20`), and the table within the panel and its 6 px bleed (fix
 * round 2: at 1280 it stood 8 px past the panel). A part is broken where its text's fragments stand on lines whose
 * middles differ by more than half a line height (an inline element's own client rects are one a fragment of each
 * child, not one a line, so their count says nothing). Every cell is a table cell, each abutting the one before it, so
 * each rule and the current month's frame run whole across the row (`apart`; run S15-year-fix3-r1: the shell's `.st`
 * made the adhika name an inline flex box, its frame 11 px short of the New moon cell).
 */
function tableLines([v, wide]) {
  const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
  if (!root) return null
  const panel = root.querySelector('.orr-yt')
  const t = panel?.querySelector('.orr-yt-t')?.getBoundingClientRect()
  const ps = panel ? getComputedStyle(panel) : null
  const pr = panel?.getBoundingClientRect()
  const over = !t || !pr || !ps ? null : Math.round(Math.max(t.right - (pr.right - parseFloat(ps.paddingRight) - parseFloat(ps.borderRightWidth) + 6), pr.left + parseFloat(ps.paddingLeft) + parseFloat(ps.borderLeftWidth) - 6 - t.left) * 10) / 10
  const lines = (e) => {
    const range = document.createRange()
    range.selectNodeContents(e)
    const mids = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0).map((r) => (r.top + r.bottom) / 2)
    return mids.length ? Math.max(...mids) - Math.min(...mids) : 0
  }
  const tall = []
  for (const r of root.querySelectorAll('.orr-yt tbody tr')) {
    // (the adhika and kṣaya rows' status may take its two parts, and the kṣaya row its two saṃkrāntis, on two lines)
    if (r.querySelector('th.orr-yt-st')) continue
    if (!wide && /[0-9०-९]{4}-[0-9०-९]{2}-[0-9०-९]{2}/.test(r.textContent)) continue
    for (const c of r.children) {
      const cs = getComputedStyle(c)
      const h = c.getBoundingClientRect().height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      if (h > 1.3 * parseFloat(cs.lineHeight)) tall.push(`row ${r.dataset.month} cell ${c.cellIndex} ${h.toFixed(1)} px`)
    }
  }
  // (an adhika name may take two lines, as its status: IN-orrery §13.5)
  const broken = [...root.querySelectorAll('.orr-yt .orr-yt-nw, .orr-yt tbody th:not(.orr-yt-st)')]
    .filter((e) => lines(e) > 0.5 * parseFloat(getComputedStyle(e).lineHeight))
    .map((e) => e.textContent.trim())
  const apart = []
  for (const r of root.querySelectorAll('.orr-yt tr')) {
    let right = null
    for (const c of r.children) {
      const b = c.getBoundingClientRect()
      const d = getComputedStyle(c).display
      if (d !== 'table-cell') apart.push(`row ${r.dataset.month ?? 'head'} cell ${c.cellIndex} ${d}`)
      else if (right !== null && Math.abs(b.left - right) > 0.5) apart.push(`row ${r.dataset.month ?? 'head'} cell ${c.cellIndex} ${(b.left - right).toFixed(1)} px from the one before`)
      right = b.right
    }
  }
  return { rows: root.querySelectorAll('.orr-yt tbody tr').length, tall, broken, over, apart }
}

/**
 * A marked row's rule against its first glyph (review 2: the 2 px inset rule lay over the first letter): the gap from
 * the rule's inner edge (the row's left + 2 px) to the first character's box, in CSS px; null where no row is marked.
 */
function barGap([v, row, text]) {
  const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
  const r = root?.querySelector(row)
  const t = r?.querySelector(text)
  if (!r || !t) return null
  const w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT)
  let n = w.nextNode()
  while (n && !n.textContent.trim()) n = w.nextNode()
  if (!n) return null
  const i = n.textContent.search(/\S/)
  const range = document.createRange()
  range.setStart(n, i)
  range.setEnd(n, i + 1)
  return Math.round((range.getBoundingClientRect().left - (r.getBoundingClientRect().left + 2)) * 10) / 10
}

/** The month table's caption begins with `from` (the record asked has landed), then the Year settled. */
async function captionFrom(ctx, from) {
  await ctx.page.waitForFunction(
    ([v, f]) =>
      !![...document.querySelectorAll(v)]
        .find((r) => r.getClientRects().length > 0)
        ?.querySelector('.orr-yt-c')
        ?.textContent?.startsWith(f),
    [VIEW, from],
    { timeout: 30_000 },
  )
  await yearSettled(ctx)
}

/** The Pañcāṅga place by the view's own field (the gazetteer's first row naming `name`). */
async function setPlace(ctx, name) {
  const input = ctx.panel().locator('.pv-place input[role="combobox"]')
  await input.click()
  await input.fill(name)
  const opt = ctx.panel().locator('.pv-place [role="option"]', { hasText: name }).first()
  await opt.waitFor({ timeout: 10_000 })
  await opt.click()
  await settledFull(ctx)
}

/**
 * Whether the Orrery stands in IK.md §16's `polar place` as it computes it (the view's place, never the chart's
 * birthplace, which the Orrery does not read): the view's place is `name`, and the day record the card and the companion
 * read carries the engine's SUNRISE_POLAR note (panchanga §15.0.2, `… at this place for <date>: … not computed.`), as
 * the companion's warning states it. Read once the companion holds the place's record (its body landed and not
 * computing) or an error, waited for up to 30 s as `settledFull` waits (a record still computing, or the last place's
 * shown meanwhile, holds no note of this one); `{ ok, read }`, `read` naming what was read: the place, the note, the
 * view's day and the companion's state. It is the Orrery's own reading of the state, which the kit's state coverage
 * takes before the active tab's chart (`holds`, IK.md §16): the chart's birthplace is not the view's place.
 */
async function polarHolds(ctx, name) {
  const read = ([v, nm]) => {
    const root = [...document.querySelectorAll(v)].find((x) => x.getClientRects().length > 0)
    const place = root?.querySelector('.pv-place input[role="combobox"]')?.value ?? null
    const body = root?.querySelector('.pv-body') ?? null
    return {
      place,
      note: [...(root?.querySelectorAll('.pv-warn li') ?? [])].map((li) => li.textContent?.trim() ?? '').find((t) => /at this place/.test(t) && /not computed\.$/.test(t)) ?? null,
      day: root?.querySelector('.pv-head h2')?.textContent?.trim() ?? null,
      state: root?.querySelector('.err-well') ? 'an error' : !body ? 'no record' : body.getAttribute('aria-busy') === 'true' || body.classList.contains('stale') ? 'computing' : 'landed',
      held: (place ?? '').startsWith(nm),
    }
  }
  await ctx.page
    .waitForFunction(
      ([v, nm]) => {
        const root = [...document.querySelectorAll(v)].find((x) => x.getClientRects().length > 0)
        if (!(root?.querySelector('.pv-place input[role="combobox"]')?.value ?? '').startsWith(nm)) return false
        if (root.querySelector('.err-well')) return true
        const body = root.querySelector('.pv-body')
        return !!body && body.getAttribute('aria-busy') !== 'true' && !body.classList.contains('stale')
      },
      [VIEW, name],
      { timeout: 30_000 },
    )
    .catch(() => null)
  const r = await ctx.page.evaluate(read, [VIEW, name])
  return {
    ok: r.held && r.note !== null,
    read: `the view's place “${r.place ?? 'none'}”, ${r.note ? `the engine's polar note “${r.note}”` : 'no polar note in the view'}; the day “${r.day ?? 'none'}”, the companion's record ${r.state}`,
  }
}

/** The place back to the home place (or the birthplace). */
async function resetPlace(ctx) {
  const reset = ctx.panel().locator('.pv-place .linkbtn', { hasText: /^Use / })
  if (await reset.count()) await reset.click()
  await settledFull(ctx)
}

/** The stored home place ({ name, lat, lon, tz }), or null when none is set. */
async function homePlace(ctx) {
  return ctx.page.evaluate(async () => {
    const r = await window.jyotish.getSettings()
    return r.ok ? (r.value.display.home.place ?? null) : null
  })
}

/**
 * The home place by Settings' Home place row (S15-A2: the fixture's place set as the home place), the gazetteer's first
 * row naming `name`, or cleared (`name` null, `Clear the home place`); back to the workspace once it is stored.
 */
async function setHome(ctx, name) {
  const page = ctx.page
  await ctx.openSettings()
  await page.getByRole('tablist', { name: 'Settings section' }).getByRole('tab', { name: 'Home place' }).click()
  if (name === null) {
    const clear = page.getByRole('button', { name: 'Clear the home place' })
    if (await clear.count()) await clear.click()
  } else {
    const field = page.locator('#settings-home-input')
    await field.click()
    await field.fill(name)
    const opt = page.locator('#settings-home-list [role="option"]').filter({ hasText: name }).first()
    await opt.waitFor({ timeout: 10_000 })
    await opt.click()
  }
  for (let t = 0; t < 40; t += 1) {
    const h = await homePlace(ctx)
    if (name === null ? h === null : h?.name === name) break
    await page.waitForTimeout(150)
  }
  await page.locator('.settings-route .route-h .back').click()
  await page.locator('.settings-route').waitFor({ state: 'detached' })
}

/** The view's date by its field (R21: the instant moves to the same clock time on that date). */
async function setDate(ctx, d) {
  const dateIn = ctx.panel().locator('#pv-date')
  await dateIn.fill(d)
  await dateIn.press('Enter')
  await settledFull(ctx)
}

/** The instant's clock hour as line 1 states it (`… YYYY-MM-DD HH:MM …`). */
const hourOf = (line1) => {
  const m = /\d{4}-\d{2}-\d{2} (\d{2}):\d{2}/.exec(line1 ?? '')
  return m ? Number(m[1]) : null
}

/**
 * Whether line 1's instant lies in the day the date field names (R21): the field names the Hindu day, sunrise to
 * sunrise, so the instant's civil date is that date or, before the next sunrise, the day after.
 */
const inDay = (line1, field) => {
  const d = /\d{4}-\d{2}-\d{2}/.exec(line1 ?? '')?.[0]
  if (!d || !field) return false
  const next = new Date(Date.parse(`${field}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
  return d === field || d === next
}

/** The places of the readout's lines and of the legend: what must not shift with line 4's words (S15-A5). */
const placesOf = (d) => ({
  ys: Object.fromEntries(Object.entries(d.ys).filter(([l]) => l !== '4')),
  legend: d.legend.map((x) => x.split('@')[1]),
  h: d.h,
  w: d.w,
})

/**
 * The ring circles as painted (a pixel probe of the drawing's capture, read in the page): for each `circle.orr-ring`,
 * the share of 360 angles where the circle's pixels differ by 24 levels or more from both fills beside it (2.5 px in
 * and out). A circle painted under an opaque fill reads near 0 (the first build hid r 202 and r 113 so).
 */
async function ringProbe(ctx) {
  const png = await ctx.page.locator(SVG).screenshot()
  return ctx.page.evaluate(
    async ([b64, s]) => {
      const svg = document.querySelector(s)
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
      const cv = new OffscreenCanvas(bmp.width, bmp.height)
      const g = cv.getContext('2d')
      g.drawImage(bmp, 0, 0)
      const img = g.getImageData(0, 0, bmp.width, bmp.height)
      const k = bmp.width / svg.getBoundingClientRect().width
      const lum = (x, y) => {
        const i = (Math.round(y) * img.width + Math.round(x)) * 4
        return (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3
      }
      return [...svg.querySelectorAll('circle.orr-ring')].map((c) => {
        const cx = Number(c.getAttribute('cx')) * k
        const cy = Number(c.getAttribute('cy')) * k
        const r = Number(c.getAttribute('r')) * k
        let seen = 0
        for (let d = 0; d < 360; d += 1) {
          const a = ((d + 0.5) * Math.PI) / 180
          const at = (q) => lum(cx + q * Math.cos(a), cy + q * Math.sin(a))
          const line = [at(r - 0.5), at(r + 0.5)]
          const inner = at(r - 2.5 * k)
          const outer = at(r + 2.5 * k)
          if (line.some((v) => Math.abs(v - inner) >= 24 && Math.abs(v - outer) >= 24)) seen += 1
        }
        return { r: Math.round((r / k) * 10) / 10, share: seen / 360 }
      })
    },
    [png.toString('base64'), SVG],
  )
}

/**
 * The Orrery's body and its readout as they stand on screen: the body's overflow and scroll, and each readout line's
 * texts in view (inside the body's box), hidden (wholly outside it, under the fold) or cut (across its edge).
 */
function bodyFacts(v) {
  const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
  const body = root?.querySelector('[data-inst="orrery"] .orr-body')
  if (!body) return null
  const b = body.getBoundingClientRect()
  const own = (t) =>
    [...t.childNodes]
      .filter((c) => c.nodeType === 3)
      .map((c) => c.textContent)
      .join('')
  const lines = {}
  const cut = []
  const hidden = new Set()
  for (const t of body.querySelectorAll('svg.inst-svg text.orr-ro')) {
    const r = t.getBoundingClientRect()
    const l = t.getAttribute('data-line')
    lines[l] = `${lines[l] ? `${lines[l]} ` : ''}${own(t)}`
    const out = r.top >= b.bottom - 0.5 || r.bottom <= b.top + 0.5 || r.left >= b.right - 0.5 || r.right <= b.left + 0.5
    const inside = r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5 && r.left >= b.left - 0.5 && r.right <= b.right + 0.5
    if (out) hidden.add(l)
    else if (!inside) cut.push(`line ${l} “${own(t)}”`)
  }
  const card = body.closest('[data-inst="orrery"]')
  const ws = root.closest('.workspace')
  // the dial's axis less the card's (review 3: a classic scroll bar moved the dial 5.5 px left of the card's axis)
  const hit = body.querySelector('[data-hit="dial"]')?.getBoundingClientRect()
  const cb = card?.getBoundingClientRect()
  const axis = hit && cb ? Math.round((hit.x + hit.width / 2 - (cb.x + cb.width / 2)) * 100) / 100 : null
  return {
    overflowY: getComputedStyle(body).overflowY,
    scrollH: body.scrollHeight,
    clientH: body.clientHeight,
    scrollTop: Math.round(body.scrollTop),
    cardH: card?.offsetHeight ?? null,
    room: ws?.clientHeight ?? null,
    lines,
    cut,
    hidden: [...hidden].sort(),
    axis,
    gutter: body.offsetWidth - body.clientWidth,
  }
}

/**
 * Copy as text, from its rest: the button says `idle` before the press. A button still saying `Copied` (a tab hidden
 * within its 1.2 s keeps it: IN-orrery §11, requested of the kit) lets the press's wait pass at once, so the clipboard
 * read would be the last copy's (run S15-day-rev2-r1: the polar spoken list compared with an earlier one).
 */
async function copyFromRest(ctx) {
  const sel = `${CARD} .inst-h button[aria-label$=" as text"]`
  const rest = await ctx.page
    .waitForFunction((s) => document.querySelector(s)?.getAttribute('data-state') === 'idle', sel, { timeout: 3000 })
    .then(
      () => true,
      () => false,
    )
  ctx.check(rest, `${ID}: Copy as text at rest (idle) before the press`)
  await copyEqualsSpoken(ctx, ID)
  // and back at rest before the next step, which may hide the tab and so keep `Copied` (run S15-year-fix3-r1: the 1982
  // copy, the Overview tab opened within its 1.2 s, and the T-IDLE copy found the button still saying it)
  const back = await ctx.page
    .waitForFunction((s) => document.querySelector(s)?.getAttribute('data-state') === 'idle', sel, { timeout: 3000 })
    .then(
      () => true,
      () => false,
    )
  ctx.check(back, `${ID}: Copy as text back at rest (idle) after the copy`)
}

/** A drag of the Moon hand by `deg` degrees about the dial's centre (the probe: it scrubs the instant). */
async function dragMoon(ctx, deg) {
  const page = ctx.page
  const d = await dial(ctx)
  const g = await page.locator(`${SVG} circle.orr-mo-g`).boundingBox()
  if (!g || !d.centre) return null
  const x0 = g.x + g.width / 2
  const y0 = g.y + g.height / 2
  const r = Math.hypot(x0 - d.centre.x, y0 - d.centre.y)
  const a0 = Math.atan2(y0 - d.centre.y, x0 - d.centre.x)
  await page.mouse.move(x0, y0)
  await page.mouse.down()
  for (let i = 1; i <= 8; i++) {
    const a = a0 + ((deg * Math.PI) / 180) * (i / 8)
    await page.mouse.move(d.centre.x + r * Math.cos(a), d.centre.y + r * Math.sin(a))
  }
  await page.mouse.up()
  await page.mouse.move(2, 2)
  await settledFull(ctx)
  return { before: d.lines['1'], after: (await dial(ctx)).lines['1'] }
}

export async function run(ctx) {
  const page = ctx.page
  const startedOn = await startTab(ctx)
  // The step reads IAST names (the app's default, which a full run's shell step leaves); a partial run's overview step
  // leaves English, so the step sets its own precondition (detail-QA r3, IQF4 K3).
  await ctx.setMode('IAST')

  await ctx.step('Pañcāṅga Orrery: beside the companion (T-TRAD), T-EQ with the limb list, shots', async () => {
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await toPanchanga(ctx)
      const c = await companion(ctx)
      const d = await dial(ctx)
      console.log(`S15 layout ${w}: ${JSON.stringify({ card: c.card, comp: c.comp, svg: [d.w, d.h], overflow: c.overflow })}`)
      // 520: the card's column, panchanga.css `.pv-dial` (IN-orrery §1)
      ctx.check(
        c.card && c.comp && c.card.w === 520 && c.comp.x > c.card.x + c.card.w && c.overflow <= 0,
        `${w}: the card (${c.card?.w} px) beside the companion (${c.comp?.w} px at x ${c.comp?.x}), no overflow (${c.overflow})`,
      )
      ctx.check(!!c.limbs && !!c.scroll, `${w}: the limb list and the day scroll in the companion (T-TRAD)`)
      // The head (IN-orrery §1, C62 (2) and (3)): each separator's dot midway between its words, the place's separator
      // the wider by the held vāra width's difference (review 1 of wave 3: the difference before the dot; review 2: after
      // it, the dot against the gloss and the place up to 28 px on); the zone line 2 px under the vāra line, the note's
      // row last, 2 px under the zone line (the empty row had stood between them, floating the zone line 18 px down)
      const vara = await page.evaluate(varaFacts, VIEW)
      ctx.check(varaProblem(vara) === null, `${w}: the vāra line's dots each midway between their words, the place's separator not the narrower (${varaWords(vara)}${varaProblem(vara) ? `: ${varaProblem(vara)}` : ''})`)
      const head = await page.evaluate((v) => {
        const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
        const hd = root?.querySelector('.pv-head')
        const b = (el) => el?.getBoundingClientRect() ?? null
        const day = b(hd?.querySelector('.pv-day'))
        const meta = b(hd?.querySelector('.pv-meta'))
        const last = hd?.lastElementChild
        return {
          meta: day && meta ? meta.top - day.bottom : null,
          note: last && meta && (last.matches('.hday, .hday-sp') ? last.getBoundingClientRect().top - meta.bottom : null),
          noteClass: last?.className ?? null,
        }
      }, VIEW)
      // ruling C62: the place stands still across weekdays (a new day record changes text only), its dots centred on each
      {
        const days = [vara]
        for (let k = 0; k < 2; k++) {
          await key(ctx, 'Shift+ArrowRight')
          days.push(await page.evaluate(varaFacts, VIEW))
        }
        await key(ctx, 'n')
        const xs = days.map((x) => x?.place ?? Number.NaN)
        const spread = Math.max(...xs) - Math.min(...xs)
        const names = new Set(days.map((x) => x?.name))
        const bad = days.map(varaProblem).filter((x) => x !== null)
        ctx.check(
          names.size === 3 && spread <= 0.5 && bad.length === 0,
          `${w}: across three weekdays (${[...names].join(' / ')}) the place stands still (its left edge ${xs.map((x) => x.toFixed(2)).join(' / ')}, ${spread.toFixed(2)} px apart) and each line's dots stand midway (${days.map(varaWords).join('; ')}${bad.length ? `: ${bad.join('; ')}` : ''})`,
        )
      }
      ctx.check(
        head.meta !== null && Math.abs(head.meta - 2) <= 0.5 && head.note !== null && Math.abs(head.note - 2) <= 0.5,
        `${w}: the zone line 2 px under the vāra line (${head.meta?.toFixed(2)}), the note's row last (${head.noteClass}), 2 px under the zone line (${head.note?.toFixed(2) ?? 'not last'})`,
      )
      const eq = ['tithi', 'nakshatra', 'yoga', 'karana'].map((l) => `${l} dial ${d.cur[l]} list ${c.rows[l]?.index}`)
      ctx.check(
        ['tithi', 'nakshatra', 'yoga', 'karana'].every((l) => Number.isInteger(d.cur[l]) && d.cur[l] === c.rows[l]?.index),
        `${w}: T-EQ each ring's current cell is the limb list's element (${eq.join('; ')})`,
      )
      console.log(`S15 readout ${w}: ${JSON.stringify(d.lines)}`)
      // the rule line at rest names its rule on the rung the kit's ladder gives it (INSTRUMENTS §1.9 `Rule · <what> ·
      // <source>`; SCOPE C72: the checks counted, then the tags short, then in the title, then the source, then the
      // short `what`; review 2: the keyed tags left `Rule` alone)
      const rl = await ruleLineSet(page, ID)
      const rg = await ruleRung(ctx, DAY_RULE)
      const rr = ruleRungProblem(rg, DAY_RULE)
      ctx.check(rr === null, `${w}: the rule line at rest names its rule in C72's order, as the kit's ladder reads it (“${rl}”; ${rungWords(rg)}${rr ? `: ${rr}` : ''})`)
      // the title row's controls at one height: the Day · Year and Sky · Sun controls 24 px, as Play beside them (the
      // prototype's 2 + 20 + 2; instruments.css's `.inst-h .segmented`; review 1 of wave 3 read 28 from controls.css)
      const tr = await page.evaluate(
        (c) => [...document.querySelectorAll(`${c} .inst-h :is(.segmented, button.orr-play)`)].filter((e) => e.getClientRects().length > 0).map((e) => [e.matches('.segmented') ? 'segmented' : 'Play', e.getBoundingClientRect().height]),
        `${VIEW} ${CARD}`,
      )
      ctx.check(tr.length === 3 && tr.every(([, h]) => h === 24), `${w}: the title row's two segmented controls and Play stand 24 px high (${tr.map(([k, h]) => `${k} ${h}`).join(', ')})`)
      if (w === 1440) {
        // T-TRAD (INSTRUMENTS §1.14): collapsing the card leaves the companion as it was, and the collapse is kept over a
        // view switch; expanded again, the dial is back
        const COMP = { companion: `${VIEW} .pv-comp`, instrument: `${VIEW} ${CARD}` }
        const rec = await traditionManifest(ctx, 'capture', COMP)
        await page.locator(`${CARD} button.inst-col`).click()
        await traditionManifest(ctx, 'assert', COMP, rec)
        await ctx.openTab('Overview')
        await ctx.openTab('Pañcāṅga')
        const kept = await page.evaluate((c) => document.querySelector(c)?.classList.contains('inst-collapsed') ?? null, `${VIEW} ${CARD}`)
        ctx.check(kept === true, `T-TRAD: the collapsed card stays collapsed over a view switch (${kept})`)
        await page.locator(`${CARD} button.inst-col`).click()
        await settledFull(ctx)
        await traditionManifest(ctx, 'assert', COMP, rec)
        ctx.check(!!(await page.locator(`${SVG} [data-hit="dial"]`).count()), 'T-TRAD: expanded again, the dial is drawn')
      }
      for (const t of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(t)
        await settled(ctx, ID)
        await ctx.shot(`orrery-${w}-${t.replace('parchment-', '')}`)
        await ctx.shot(`orrery-${w}-${t.replace('parchment-', '')}-card`, page.locator(`${VIEW} .pv-dial`))
        // every ring circle painted over the fills it borders (r 202 between the sign and nakṣatra bands, r 113 between
        // the tithi and karaṇa bezels among them), and both legend rows kept at the 900 px window
        const rings = await ringProbe(ctx)
        ctx.check(
          rings.length === 8 && rings.every((q) => q.share >= 0.8),
          `${w} ${t}: each ring circle is painted, seen against both fills beside it at ≥ 80 % of 360 angles (${rings.map((q) => `r ${q.r}: ${Math.round(q.share * 100)} %`).join(', ')})`,
        )
        const legendRows = new Set((await dial(ctx)).legend.map((x) => x.split('@')[1])).size
        ctx.check(legendRows === 2, `${w} ${t}: both legend rows drawn (janma · Lagna · gaṇḍānta · instant / elapsed · Śukla · Kṛṣṇa · fixed karaṇa): ${legendRows}`)
      }
      await ctx.setTheme('parchment-light')
      // Scrolled to the end, the card has left with the companion: it stands over no strip and not over the foot.
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, el.scrollHeight))
      await page.waitForTimeout(200)
      const end = await page.evaluate((v) => {
        const root = document.querySelector(v)
        const r = (el) => (el ? el.getBoundingClientRect() : null)
        const card = r(root.querySelector('.pv-dial'))
        const wide = [...root.querySelectorAll('.pv-wide .panel, .pv-wide .pv-foot')].map((el) => r(el))
        const ws = r(document.querySelector('.workspace'))
        const shown = wide.filter((b) => b.bottom > ws.top && b.top < ws.bottom)
        return {
          card: card && { top: card.top, bottom: card.bottom },
          shown: shown.length,
          over: shown.filter((b) => card && card.bottom > b.top + 0.5 && card.top < b.bottom - 0.5 && card.right > b.left + 0.5).length,
        }
      }, VIEW)
      ctx.check(
        end.shown > 0 && end.over === 0,
        `${w}: scrolled to the end, the strips and the foot (${end.shown} shown) stand clear of the card (${end.over} under it; card ${end.card ? `${Math.round(end.card.top)}–${Math.round(end.card.bottom)}` : 'none'})`,
      )
      await ctx.shot(`orrery-${w}-end`)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    }
    const e = await registry(ctx, ID)
    console.log(
      `S15 registry: ${JSON.stringify({ texts: e.texts, strokes: e.strokes, overlaps: e.overlaps, clipped: e.clipped, crossings: e.crossings, small: e.small, problems: e.problems, counts: e.counts, nodes: e.nodes })}`,
    )
    ctx.check(e.nodes > 0 && e.nodes <= 700, `${ID}: the drawing has ${e.nodes} nodes (≤ 700, T1-01)`)
    // every ring label has a place in its cell, in Latin and under Devanagari labels, in both frames (none left out)
    const group = page.getByRole('radiogroup', { name: 'Label language' })
    let was = null
    await ctx.openTab('Overview')
    for (const n of ['English', 'IAST', 'देवनागरी']) if (await group.getByRole('radio', { name: n, exact: true }).isChecked()) was = n
    for (const script of ['Latin', 'Devanagari']) {
      if (script === 'Devanagari') await ctx.setMode('hi')
      for (const w of [1440, 1280]) {
        await ctx.setWindow(w, 900)
        await toPanchanga(ctx)
        for (const f of ['Sky', 'Sun']) {
          await toFrame(ctx, f)
          const r = await registry(ctx, ID)
          ctx.check(
            r.counts?.labelsLeft === 0 && r.crossings === 0 && r.overlaps === 0,
            `${w} ${f} ${script}: every sign and nakṣatra label drawn (${r.counts?.labelsLeft} left out), no crossing (${r.crossings}) or overlap (${r.overlaps})${r.problems.length ? ` (${r.problems.slice(0, 4).join('; ')})` : ''}`,
          )
          if (script === 'Devanagari' && w === 1440) await ctx.shot(`orrery-deva-${f.toLowerCase()}-card`, page.locator(`${VIEW} .pv-dial`))
        }
        // the inspector is visible text: its cells name the nakṣatra and the yoga as the limb list beside it does, in
        // the label mode (ruling 14; review 1 of wave 3: under Devanagari labels they were the spoken list's IAST)
        if (w === 1440) {
          const ins = await page.evaluate((v) => {
            const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
            const main = (l) => root?.querySelector(`.limb[data-limb="${l}"] .main`)?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
            // each Devanagari letter of the three sections in a `sa-Deva` element, its digits plain numbers (kit/rule
            // `ruleRuns`; IN-orrery §3; review 2 of wave 3: untagged)
            const runs = { tagged: 0, untagged: [] }
            for (const li of document.querySelectorAll('aside.inspector [data-sec^="orrery."] li')) {
              const walk = document.createTreeWalker(li, NodeFilter.SHOW_TEXT)
              for (let t = walk.nextNode(); t; t = walk.nextNode())
                if (/[\u0900-\u0965\u0970-\u097F]/u.test(t.nodeValue ?? '')) {
                  if (t.parentElement?.closest('[lang]')?.getAttribute('lang') === 'sa-Deva') runs.tagged += 1
                  else runs.untagged.push(t.nodeValue)
                }
            }
            return { cells: [...document.querySelectorAll('aside.inspector [data-sec="orrery.cells"] li')].map((li) => li.textContent ?? ''), nak: main('nakshatra'), yoga: main('yoga'), runs }
          }, VIEW)
          const nameOf = (l, ring) => l?.split(` (${ring} `)[0] ?? ''
          const nak = nameOf(ins.cells[0], 'nakṣatra')
          const yoga = nameOf(ins.cells[2], 'yoga')
          const deva = /[ऀ-ॿ]/
          ctx.check(
            ins.cells.length === 3 && !!nak && !!yoga && ins.nak.startsWith(nak) && ins.yoga.startsWith(yoga) && deva.test(nak) === (script === 'Devanagari') && deva.test(yoga) === (script === 'Devanagari'),
            `${script}: the inspector's cells name the nakṣatra and the yoga as the limb list does (“${nak}” / “${ins.nak}”; “${yoga}” / “${ins.yoga}”)`,
          )
          ctx.check(
            ins.runs.untagged.length === 0 && (script === 'Devanagari') === ins.runs.tagged > 0,
            `${script}: each Devanagari run of the inspector's sections is tagged sa-Deva (${ins.runs.tagged} tagged${ins.runs.untagged.length ? `; untagged: “${ins.runs.untagged.slice(0, 4).join('”, “')}”` : ''})`,
          )
        }
        await toFrame(ctx, 'Sky')
      }
    }
    await ctx.openTab('Overview')
    if (was) await group.getByRole('radio', { name: was, exact: true }).click()
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Pañcāṅga Orrery: keys (±1 h, ⇧ ±1 day, ↑/↓, Space, N), the day scroll’s now line, the date field ↔ instant (R21), the Moon-hand drag', async () => {
    await ctx.setWindow(1440, 900)
    await toPanchanga(ctx)
    const d0 = await dial(ctx)
    const s0 = (await companion(ctx)).scrollNow
    await key(ctx, 'ArrowRight')
    const d1 = await dial(ctx)
    const s1 = (await companion(ctx)).scrollNow
    ctx.check(d1.lines['1'] !== d0.lines['1'] && hourOf(d1.lines['1']) === (hourOf(d0.lines['1']) + 1) % 24, `→ moves the instant an hour (“${d0.lines['1']}” → “${d1.lines['1']}”)`)
    // the day scroll follows the instant: its now line's time is line 1's, before and after the step
    const hm = (l) => /\d{4}-\d{2}-\d{2} (\d{2}:\d{2})/.exec(l ?? '')?.[1] ?? null
    ctx.check(s0 !== null && s0 === hm(d0.lines['1']) && s1 === hm(d1.lines['1']), `the day scroll's now line follows the instant (${s0} → ${s1}; line 1 ${hm(d0.lines['1'])} → ${hm(d1.lines['1'])})`)
    // T-A11Y: the dial's accessible name is the spoken list's first line; ← goes back the hour and says the instant it
    // reaches and the limbs that changed (review 2: the keys were silent)
    const named = await page.evaluate((c) => ({ label: document.querySelector(`${c} svg.inst-svg [data-hit="dial"]`)?.getAttribute('aria-label') ?? null, first: document.querySelector(`${c} .inst-spoken li`)?.textContent?.trim() ?? null }), CARD)
    ctx.check(!!named.label && named.label === named.first, `T-A11Y: the dial's name is the spoken list's first line (“${named.label}” / “${named.first}”)`)
    const was0 = await liveText(ctx)
    await key(ctx, 'ArrowLeft')
    const dL = await dial(ctx)
    const saidL = await liveSaid(ctx, was0, instantOf(dL.lines['1']))
    ctx.check(
      instantOf(dL.lines['1']) === instantOf(d0.lines['1']) && saidL.startsWith(`${instantOf(dL.lines['1'])}: `),
      `← goes back the hour to “${instantOf(d0.lines['1'])}” (“${instantOf(dL.lines['1'])}”) and says it with the limbs that changed (“${saidL}”)`,
    )
    await key(ctx, 'ArrowRight')
    // Space plays (a day a second) and pauses; nothing played before it (no autoplay)
    const p0 = await companion(ctx)
    // every frame while playing: the readout's words and the current cells' outlines (review 1 of the fix round: each
    // sunrise crossed blanked lines 1, 2 and 5 to `Day record: computing` and dropped the outlines until the host's
    // record for the new day landed)
    await page.evaluate((sv) => {
      const out = []
      window.__orrPlay = out
      const tick = () => {
        const svg = document.querySelector(sv)
        if (svg) {
          const ro = [...svg.querySelectorAll('text.orr-ro')]
          out.push({ l1: ro.filter((t) => t.getAttribute('data-line') === '1').map((t) => t.textContent).join(' '), pending: ro.filter((t) => t.hasAttribute('data-pending')).map((t) => `${t.getAttribute('data-line')}:${t.getAttribute('data-pending')}`), cur: svg.querySelectorAll('path.orr-cur[data-limb]').length })
        }
        if (window.__orrPlay === out && out.length < 600) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }, SVG)
    await page.locator(`${SVG} [data-hit="dial"]`).focus()
    await page.keyboard.press(' ')
    await page.waitForTimeout(1200)
    const p1 = await companion(ctx)
    const l1 = (await dial(ctx)).lines['1']
    await page.keyboard.press(' ')
    const played = await page.evaluate(() => {
      const out = window.__orrPlay ?? []
      window.__orrPlay = null
      return out
    })
    await settledFull(ctx)
    {
      const days = [...new Set(played.map((x) => /\d{4}-\d{2}-\d{2}/.exec(x.l1)?.[0]).filter(Boolean))]
      const blank = played.filter((x) => x.pending.length > 0 || /computing/.test(x.l1) || x.cur < 5)
      ctx.check(
        played.length > 10 && days.length >= 2 && blank.length === 0,
        `Play across a sunrise: ${played.length} frames over ${days.join(', ')}, none pending and every frame with its five current cells (${blank.length} not: ${blank
          .slice(0, 3)
          .map((x) => `“${x.l1}” ${x.pending.join(' ')} ${x.cur} cells`)
          .join('; ') || 'none'})`,
      )
    }
    const p2 = await companion(ctx)
    const l2 = (await dial(ctx)).lines['1']
    await page.waitForTimeout(800)
    const l3 = (await dial(ctx)).lines['1']
    ctx.check(
      p0.playing === 'false' && p1.playing === 'true' && l1 !== d1.lines['1'] && p2.playing === 'false' && l2 === l3,
      `Space plays (${p0.playing} → ${p1.playing}; “${d1.lines['1']}” → “${l1}”) and pauses (${p2.playing}; “${l2}” stays “${l3}”)`,
    )
    // the Play button keeps its name (its state is aria-pressed), and a click says what Space says (review 2)
    const playBtn = page.locator(`${CARD} .orr-play`)
    const wasP = await liveText(ctx)
    await playBtn.click()
    const saidP = await liveSaid(ctx, wasP, 'Playing')
    const nameOn = ((await playBtn.textContent()) ?? '').trim()
    // a collapsed card has no Play button and no dial: Play stops with it, and the instant stands
    await page.locator(`${CARD} button.inst-col`).click()
    await page.waitForTimeout(300)
    const cl1 = await page.evaluate(() => document.querySelector('.tab-panel:not([style*="none"]) #pv-date')?.value ?? null)
    const ln1 = (await companion(ctx)).scrollNow
    await page.waitForTimeout(1200)
    const ln2 = (await companion(ctx)).scrollNow
    await page.locator(`${CARD} button.inst-col`).click()
    await settledFull(ctx)
    const pAfter = await companion(ctx)
    ctx.check(
      saidP.startsWith('Playing') && nameOn === 'Play' && ln1 === ln2 && pAfter.playing === 'false',
      `Play: a click says “${saidP}”, its name stays “${nameOn}” while pressed; collapsing the card stops it (the day scroll's now line ${ln1} → ${ln2} over 1.2 s, the date field ${cl1}; pressed after ${pAfter.playing})`,
    )
    await key(ctx, 'n')
    await key(ctx, 'ArrowRight')
    const dB = await dial(ctx)
    const wasS = await liveText(ctx)
    await key(ctx, 'Shift+ArrowRight')
    const c2 = await companion(ctx)
    const d2 = await dial(ctx)
    const [dateB, timeB] = instantOf(dB.lines['1']).split(' ')
    const [dateA, timeA] = instantOf(d2.lines['1']).split(' ')
    const saidS = await liveSaid(ctx, wasS, instantOf(d2.lines['1']))
    ctx.check(
      c2.today === 'false' && inDay(d2.lines['1'], c2.date) && dateA === daysOn(dateB, 1) && timeA === timeB && saidS.startsWith(instantOf(d2.lines['1'])),
      `⇧→ moves to the same clock time a civil day on (“${instantOf(dB.lines['1'])}” → “${instantOf(d2.lines['1'])}”), said (“${saidS}”); Today is not pressed (${c2.today}); the date field (${c2.date}) is the instant's day`,
    )
    await key(ctx, 'Shift+ArrowLeft')
    const dS = await dial(ctx)
    ctx.check(instantOf(dS.lines['1']) === instantOf(dB.lines['1']), `⇧← moves back to the same clock time a civil day before (“${instantOf(dS.lines['1'])}”, was “${instantOf(dB.lines['1'])}”)`)
    await key(ctx, 'Shift+ArrowRight')
    // ⌘⇧→ and ⌥⇧→ pass through to the shell (kit/keys): the instant does not move
    await page.locator(`${SVG} [data-hit="dial"]`).focus()
    for (const chord of ['Alt+Shift+ArrowRight', 'Control+Shift+ArrowRight']) await page.keyboard.press(chord)
    await settledFull(ctx)
    const dC = await dial(ctx)
    ctx.check(instantOf(dC.lines['1']) === instantOf(d2.lines['1']), `⌥⇧→ and ⌃⇧→ leave the instant (“${instantOf(dC.lines['1'])}”, was “${instantOf(d2.lines['1'])}”)`)
    // ↓ from no focus: the sign ring (no limb row), then the nakṣatra ring (its rows marked)
    await key(ctx, 'ArrowDown')
    ctx.check(
      (await dial(ctx)).sel.some((x) => x.startsWith('sign')),
      `↓ focuses the outermost ring, the signs (${(await dial(ctx)).sel.join(', ')})`,
    )
    await key(ctx, 'ArrowDown')
    const d3 = await dial(ctx)
    const c3 = await companion(ctx)
    const fx = Object.entries(c3.rows)
      .filter(([, r]) => r.fx)
      .map(([k]) => k)
    ctx.check(d3.sel.length > 0 && fx.length > 0, `↓ focuses a ring (${d3.sel.join(', ')}) and its limb rows are marked in the list (${fx.join(', ') || 'none'})`)
    // ↑ goes back out to the sign ring; ↓ ↓ ↓ ↓ on to the tithi ring, marked on the dial by its focus arc (the current
    // tithi keeps its elapsed wash: review 1 found nothing marked); Escape clears the focus and the rows' marks
    await key(ctx, 'ArrowUp')
    const dU = await dial(ctx)
    ctx.check(dU.sel.length > 0 && dU.sel.every((x) => x.startsWith('sign')), `↑ after ↓ ↓ moves back out to the sign ring (${dU.sel.join(', ')})`)
    for (let i = 0; i < 3; i++) await key(ctx, 'ArrowDown')
    const dT = await dial(ctx)
    const tArc = await page.evaluate((s) => document.querySelectorAll(`${s} .orr-sel-a[data-sel^="tithi:"]`).length, SVG)
    ctx.check(dT.sel.length === 1 && dT.sel[0] === `tithi:${dT.cur.tithi}` && tArc === 1 && (await companion(ctx)).rows.tithi?.fx === true, `↓ to the tithi ring marks its current cell on the dial (${dT.sel.join(', ')}, ${tArc} arc) and its limb row`)
    await key(ctx, 'Escape')
    const dE = await dial(ctx)
    const fxE = Object.entries((await companion(ctx)).rows).filter(([, r]) => r.fx)
    ctx.check(dE.sel.length === 0 && fxE.length === 0, `Escape clears the ring focus (${dE.sel.join(', ') || 'none'}) and the rows' marks (${fxE.map(([k]) => k).join(', ') || 'none'})`)
    // the focus stays on the dial through every listed key, pressed without focusing it again (review 2: the helper
    // focused it before each press, so a key that dropped it would pass)
    await page.locator(`${SVG} [data-hit="dial"]`).focus()
    const lost = []
    for (const k of ['ArrowRight', 'ArrowLeft', 'Shift+ArrowRight', 'Shift+ArrowLeft', 'ArrowDown', 'ArrowUp', ']', '[', 's', 's', 'n']) {
      if (!(await keyKept(ctx, k))) lost.push(k)
      if (k === 's') await page.waitForTimeout(700)
    }
    // Space plays and Space pauses (the drawing settles only once paused)
    await page.keyboard.press(' ')
    await page.waitForTimeout(300)
    if (!(await keyKept(ctx, ' '))) lost.push('Space')
    await key(ctx, 'n')
    ctx.check(lost.length === 0, `the dial keeps the focus through ← → ⇧← ⇧→ ↑ ↓ [ ] S Space N (lost on ${lost.join(', ') || 'none'})`)
    await key(ctx, 'Escape')
    // R21: the date field moves the instant to the same clock time on that date (the instant the sweep's N left: now)
    const dN = await dial(ctx)
    await setDate(ctx, '2026-12-20')
    const d4 = await dial(ctx)
    const c4 = await companion(ctx)
    ctx.check(
      c4.date === '2026-12-20' && inDay(d4.lines['1'], '2026-12-20') && hourOf(d4.lines['1']) === hourOf(dN.lines['1']),
      `the date field 2026-12-20 moves the instant into that day at the same clock hour (${c4.date}; “${d4.lines['1']}”, was “${dN.lines['1']}”)`,
    )
    const drag = await dragMoon(ctx, 20)
    ctx.check(!!drag && drag.after !== drag.before, `a drag of the Moon hand scrubs the instant (“${drag?.before}” → “${drag?.after}”)`)
    const c5 = await companion(ctx)
    const d5 = await dial(ctx)
    ctx.check(inDay(d5.lines['1'], c5.date), `the date field follows the dragged instant (${c5.date}; “${d5.lines['1']}”)`)
    await key(ctx, 'n')
    const c6 = await companion(ctx)
    const d6 = await dial(ctx)
    ctx.check(c6.today === 'true' && / now /.test(` ${d6.lines['1'] ?? ''} `), `N returns to now; Today pressed (${c6.today}; “${d6.lines['1']}”)`)
  })

  await ctx.step('Pañcāṅga Orrery: T-LINK both ways, Sky ⇄ Sun', async () => {
    await ctx.setWindow(1440, 900)
    await toPanchanga(ctx)
    // a limb row hovered outlines its cell on the dial
    await page.locator(`${VIEW} .limb[data-limb="nakshatra"]`).first().hover()
    await settled(ctx, ID)
    const d1 = await dial(ctx)
    ctx.check(
      d1.rv.some((r) => r.startsWith('nakshatra:')),
      `a limb row hovered outlines its nakṣatra cell on the dial (${d1.rv.join(', ') || 'none'})`,
    )
    await page.mouse.move(2, 2)
    await settled(ctx, ID)
    // a dial cell hovered REVEALs its limb row and its day-scroll segment
    const d = await dial(ctx)
    const lab = await page.locator(`${SVG} text[data-tithi="${d.cur.tithi}"]`).boundingBox()
    if (lab) await page.mouse.move(lab.x + lab.width / 2, lab.y + lab.height / 2)
    await page.waitForFunction((v) => !![...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)?.querySelector('.limb.rv'), VIEW, { timeout: 5000 }).catch(() => undefined)
    const c2 = await companion(ctx)
    ctx.check(
      !!lab && c2.rows.tithi?.rv === true && c2.rows.tithi.index === d.cur.tithi && c2.scrollRv.some((r) => r.toLowerCase() === 'tithi'),
      `the current tithi's cell hovered REVEALs its limb row (${JSON.stringify(c2.rows.tithi)}) and its day-scroll segment (${c2.scrollRv.join(', ') || 'none'})`,
    )
    // the REVEAL's look: the row in the hover wash (the prototype's `.limb.rv`), no accent bar; the segment in the same
    // wash inside a 2 px frame in the accent's line tint (review 1 of the fix round: the selection's look, and the full
    // accent over the current segment's frame), twice the current segment's frame, so the current segment revealed
    // reads apart from it at rest (review 2: a 1 px frame in the same tint, inside the current frame, read the same)
    const rvLook = await page.evaluate((v) => {
      const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
      const token = (prop, name) => {
        const probe = document.createElement('div')
        probe.style[prop] = `var(${name})`
        root.appendChild(probe)
        const out = getComputedStyle(probe)[prop]
        probe.remove()
        return out
      }
      const row = root.querySelector('.limb.rv')
      const seg = root.querySelector('.ds .seg-rv')
      const cur = root.querySelector('.ds rect.seg.cur')
      return {
        bg: row ? getComputedStyle(row).backgroundColor : null,
        shadow: row ? getComputedStyle(row).boxShadow : null,
        hover: token('backgroundColor', '--bg-hover'),
        stroke: seg ? getComputedStyle(seg).stroke : null,
        fill: seg ? getComputedStyle(seg).fill : null,
        width: seg ? parseFloat(getComputedStyle(seg).strokeWidth) : null,
        curStroke: cur ? getComputedStyle(cur).stroke : null,
        curWidth: cur ? parseFloat(getComputedStyle(cur).strokeWidth) : null,
        line: token('color', '--accent-line'),
      }
    }, VIEW)
    ctx.check(
      rvLook.bg === rvLook.hover && rvLook.shadow === 'none' && rvLook.stroke === rvLook.line && rvLook.fill === rvLook.hover && rvLook.width === 2 && rvLook.curStroke === rvLook.line && rvLook.curWidth === 1,
      `REVEAL: the limb row in the hover wash (${rvLook.bg} against --bg-hover ${rvLook.hover}, box-shadow ${rvLook.shadow}), the day-scroll segment in the hover wash (${rvLook.fill}) inside a ${rvLook.width} px frame in --accent-line (${rvLook.stroke} against ${rvLook.line}), apart from the current segment's ${rvLook.curWidth} px frame (${rvLook.curStroke})`,
    )
    // the pointer kept on the cell (`hover`: the harness moves it to the corner before a shot otherwise, and runs
    // S15-fix1-r1 and r2 shot no REVEAL)
    await ctx.shot('orrery-reveal', undefined, { hover: true })
    // the inspector's cells at the instant (T1-01 Tests, R-D; R-C): the nakṣatra, the pāda and the yoga the dial marks
    // current, each span from whole arc-seconds, the yoga `avoided` exactly where it is Vyatīpāta or Vaidhṛti (review 1 of
    // the fix round: neither was built)
    {
      const cells = await page.evaluate(() => [...document.querySelectorAll('aside.inspector [data-sec="orrery.cells"] li')].map((li) => li.textContent ?? ''))
      const dm = (min) => `${Math.floor(min / 60)}°${String(min % 60).padStart(2, '0')}′`
      const nk = d.cur.nakshatra
      const yg = d.cur.yoga
      const want = [`(nakṣatra ${nk + 1} of 27): the Moon’s sidereal longitude in ${dm(nk * 800)}–${dm(nk * 800 + 800)}`, ` pāda `, `(yoga ${yg + 1} of 27)${yg === 16 || yg === 26 ? ', avoided' : ''}: the Sun’s and the Moon’s sidereal longitudes summed in ${dm(yg * 800)}–${dm(yg * 800 + 800)}`]
      ctx.check(
        cells.length === 3 && want.every((w, i) => cells[i].includes(w)) && cells.every((l) => /\d+°\d\d′(\d\d″)?–\d+°\d\d′(\d\d″)?$/.test(l)),
        `the inspector's cells at the instant: ${cells.join(' | ') || 'no section'} (nakṣatra ${nk + 1}, yoga ${yg + 1})`,
      )
    }
    await page.mouse.move(2, 2)
    await page.waitForTimeout(200)
    const c3 = await companion(ctx)
    ctx.check(!Object.values(c3.rows).some((r) => r.rv) && c3.scrollRv.length === 0, 'the pointer gone, no row and no segment stays revealed')
    // the selection (INSTRUMENTS T1-01 Companion and linking; IN-orrery §5, ruling C70): a hover links both ways and
    // selects nothing; a click or Enter on the current tithi's cell, or on the tithi row's key, selects it on the dial
    // and in the limb list, and the inspector names it. Escape clears it where the focus is (the cell's target, or the
    // row's key); with nothing selected there is nothing to clear
    {
      const ti = (await dial(ctx)).cur.tithi
      const cell = `${VIEW} ${SVG} [data-hit="tithi"][data-index="${ti}"]`
      const key = `${VIEW} .limb[data-limb="tithi"] button.limb-k`
      await linkBothWays(ctx, 'T-LINK selection', {
        instr: cell,
        companion: key,
        linked: '[data-linked]',
        selected: '[data-selected]',
        inspector: 'aside.inspector [data-sec="orrery.sel"]',
        key: `(tithi ${ti + 1} of 30)`,
        clear: async () => {
          if (await page.locator(`${VIEW} .limb.sel`).count()) await page.keyboard.press('Escape')
        },
      })
      // the selection's look: a 2 px accent frame inside the cell on the dial; the row in the accent wash with a 2 px accent
      // rule at its left edge (the tables' selected row), apart from the REVEAL's hover wash and the ring focus's rule
      await page.locator(cell).click()
      await settled(ctx, ID)
      const look = await page.evaluate((v) => {
        const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
        const token = (prop, name) => {
          const probe = document.createElement('div')
          probe.style[prop] = `var(${name})`
          root.appendChild(probe)
          const out = getComputedStyle(probe)[prop]
          probe.remove()
          return out
        }
        const pick = [...root.querySelectorAll('svg.inst-svg [data-pick]')]
        const row = root.querySelector('.limb.sel')
        return {
          picks: pick.map((m) => m.getAttribute('data-pick')),
          stroke: pick[0] ? getComputedStyle(pick[0]).stroke : null,
          width: pick[0] ? parseFloat(getComputedStyle(pick[0]).strokeWidth) : null,
          accent: token('color', '--accent'),
          bg: row ? getComputedStyle(row).backgroundColor : null,
          wash: token('backgroundColor', '--accent-wash'),
          shadow: row ? getComputedStyle(row).boxShadow : null,
          pressed: row?.querySelector('button.limb-k')?.getAttribute('aria-pressed') ?? null,
          said: document.querySelector('[data-inst="orrery"] svg.inst-svg [data-selected]')?.getAttribute('aria-label') ?? null,
        }
      }, VIEW)
      ctx.check(
        JSON.stringify(look.picks) === JSON.stringify([`tithi:${ti}`]) && look.stroke === look.accent && look.width === 2 && look.bg === look.wash && /inset/.test(look.shadow ?? '') && (look.shadow ?? '').includes(look.accent) && look.pressed === 'true' && /^Tithi ring: .+, at the instant; selected$/.test(look.said ?? ''),
        `the selection's look: the cell framed ${look.width} px in ${look.stroke} (--accent ${look.accent}; ${look.picks.join(', ') || 'no frame'}), the row in ${look.bg} (--accent-wash ${look.wash}) with ${look.shadow}, its key pressed (${look.pressed}); the cell's target named "${look.said}"`,
      )
      await ctx.shot('orrery-select', undefined, { hover: true })
      // a click inside the dial outside the five rings (the hub) clears it
      const hub = await page.locator(`${VIEW} ${SVG} [data-hit="dial"]`).boundingBox()
      if (hub) await page.mouse.click(hub.x + hub.width / 2, hub.y + hub.height / 2)
      const cleared = await page.locator(`${VIEW} [data-selected]`).count()
      ctx.check(!!hub && cleared === 0, `a click on the hub clears the selection (${cleared} marked after it)`)
      // Enter on the dial's Tab stop with no ring focused says how to select; with a ring focused it selects its cell
      await page.locator(`${VIEW} ${SVG} [data-hit="dial"]`).focus()
      await page.keyboard.press('Enter')
      const none = await page.locator(`${VIEW} [data-selected]`).count()
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Enter')
      const sign = await page.evaluate(() => document.querySelector('[data-inst="orrery"] svg.inst-svg [data-pick]')?.getAttribute('data-pick') ?? null)
      await page.keyboard.press('Escape')
      const after = await page.locator(`${VIEW} [data-selected]`).count()
      ctx.check(none === 0 && /^sign:\d+$/.test(sign ?? '') && after === 0, `Enter with no ring focused selects nothing (${none}); ↓ then Enter selects the rāśi ring's current cell (${sign}); Escape clears it (${after})`)
      // a cell's target keeps the focus as the instant moves into the ring's next cell, and the card's keys still work
      // there (review 1 of wave 3: its key of ring and index replaced it at each new cell, the focus fell to the page,
      // and Space no longer paused Play)
      await page.locator(`${VIEW} ${SVG} [data-hit="tithi"]`).click()
      await settled(ctx, ID)
      const tBefore = (await dial(ctx)).cur.tithi
      // a day on at a time until the tithi changes (a tithi can outlast a day: run S15-w3-fix1-r1 kept tithi 6 over one)
      let tAfter = tBefore
      let days = 0
      for (; days < 3 && tAfter === tBefore; days++) {
        await page.keyboard.press('Shift+ArrowRight')
        await settled(ctx, ID)
        tAfter = (await dial(ctx)).cur.tithi
      }
      const held = await page.evaluate(() => {
        const a = document.activeElement
        return { hit: a?.getAttribute?.('data-hit') ?? null, index: a?.getAttribute?.('data-index') ?? null, inCard: !!a?.closest?.('[data-inst="orrery"]') }
      })
      const play = page.locator(`${VIEW} ${CARD} button.orr-play`)
      await page.keyboard.press(' ')
      const on = await play.getAttribute('aria-pressed')
      await page.keyboard.press(' ')
      const off = await play.getAttribute('aria-pressed')
      ctx.check(
        tAfter !== tBefore && held.inCard && held.hit === 'tithi' && held.index === String(tAfter) && on === 'true' && off === 'false',
        `a click on the tithi's cell, then ⇧→ into tithi ${tAfter + 1} (from ${tBefore + 1}): the focus stays on its target (${held.hit ?? 'none'} ${held.index ?? ''}, in the card ${held.inCard}), and Space plays (${on}) and pauses (${off}) there`,
      )
      for (let k = 0; k < days; k++) await page.keyboard.press('Shift+ArrowLeft')
      await page.keyboard.press('Escape')
      await settled(ctx, ID)
      // the focus is one (IN-orrery §5; review 2 of wave 3: after a click ↓ went on from outside the rings and said the
      // sign ring's cell while the clicked target kept the focus, and Enter then selected the clicked cell): a click on
      // the nakṣatra's cell, then ↓ says the yoga ring's cell, the focus and the ring focus both on it, and Enter
      // selects it; Escape gives the focus back to the dial
      {
        const nk = (await dial(ctx)).cur.nakshatra
        await page.locator(`${VIEW} ${SVG} [data-hit="nakshatra"]`).click()
        await settled(ctx, ID)
        const was = await liveText(ctx)
        await page.keyboard.press('ArrowDown')
        const said = await liveSaid(ctx, was, 'yoga ring: ')
        await settledFull(ctx)
        const d1 = await dial(ctx)
        const yi = d1.cur.yoga
        const held = await page.evaluate(() => ({ hit: document.activeElement?.getAttribute?.('data-hit') ?? null, index: document.activeElement?.getAttribute?.('data-index') ?? null }))
        const was2 = await liveText(ctx)
        await page.keyboard.press('Enter')
        const sel = await liveSaid(ctx, was2, 'Selected: ')
        const pick = await page.evaluate(() => document.querySelector('[data-inst="orrery"] svg.inst-svg [data-pick]')?.getAttribute('data-pick') ?? null)
        await page.keyboard.press('Escape')
        await settled(ctx, ID)
        const back = await page.evaluate(() => document.activeElement?.getAttribute?.('data-hit') ?? null)
        const of = `(yoga ${yi + 1} of 27)`
        ctx.check(
          said.startsWith('yoga ring: ') && said.endsWith(of) && held.hit === 'yoga' && held.index === String(yi) && d1.sel.length > 0 && d1.sel.every((x) => x === `yoga:${yi}`) && pick === `yoga:${yi}` && sel === `Selected: ${said.slice('yoga ring: '.length)}` && back === 'dial',
          `a click on the nakṣatra's cell (${nk + 1}), then ↓: said “${said}”, the focus on ${held.hit ?? 'none'} ${held.index ?? ''}, the ring focus on ${d1.sel.join(', ') || 'none'}; Enter selects ${pick ?? 'none'} (“${sel}”); Escape gives the focus to ${back ?? 'none'}`,
        )
      }
      // the companion's route says the selection too, in the dial's words (IN-orrery §5; review 2 of wave 3: it was
      // silent): the tithi row's key clicked, clicked again, Enter on it, Escape there
      {
        const k = page.locator(`${VIEW} .limb[data-limb="tithi"] button.limb-k`)
        const ti = (await dial(ctx)).cur.tithi
        const said = []
        for (const [act, want] of [
          [() => k.click(), 'Selected: '],
          [() => k.click(), 'Selection cleared'],
          [() => k.press('Enter'), 'Selected: '],
          [() => k.press('Escape'), 'Selection cleared'],
        ]) {
          const was = await liveText(ctx)
          await act()
          said.push(await liveSaid(ctx, was, want))
        }
        await settled(ctx, ID)
        const left = await page.locator(`${VIEW} [data-selected]`).count()
        ctx.check(
          said[0].startsWith('Selected: ') && said[0].endsWith(`(tithi ${ti + 1} of 30)`) && said[2] === said[0] && said[1] === 'Selection cleared' && said[3] === 'Selection cleared' && left === 0,
          `the tithi row's key says each selection and clearing (${said.map((x) => `“${x}”`).join(', ')}; ${left} marked after)`,
        )
      }
    }
    // Sky ⇄ Sun: the same cells current in either frame; S toggles
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await toFrame(ctx, 'Sun')
      const s = await dial(ctx)
      const c = await companion(ctx)
      const limbs = ['tithi', 'nakshatra', 'yoga', 'karana']
      ctx.check(
        limbs.every((l) => Number.isInteger(s.cur[l]) && s.cur[l] === c.rows[l]?.index),
        `${w} Sun frame: T-EQ each ring's current cell is the limb list's element (${limbs.map((l) => `${l} dial ${s.cur[l]} list ${c.rows[l]?.index}`).join('; ')})`,
      )
      for (const t of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(t)
        await settled(ctx, ID)
        await ctx.shot(`orrery-sun-${w}-${t.replace('parchment-', '')}-card`, page.locator(`${VIEW} .pv-dial`))
      }
      await ctx.setTheme('parchment-light')
      if (w === 1440) {
        // the Sun frame's words and titles hold no developer string (§4.12), and its accessibility tree is recorded
        await devStrings(ctx, ID)
        for (const f of ['Sun', 'Sky']) {
          await toFrame(ctx, f)
          const ax = await axTree(ctx, ID)
          console.log(`S15 axTree ${f}:\n${ax}`)
          // the snapshot quotes a node whose text holds `: ` (`- 'img "Pañcāṅga at …: …"'`)
          const imgs = ax.match(/- '?img "Pañcāṅga at [^"]*"/g) ?? []
          ctx.check(
            imgs.length === 1 && /radiogroup "Pañcāṅga Orrery frame"/.test(ax) && /button "Play"/.test(ax) && !/button "Pause"/.test(ax),
            `T-A11Y ${f}: one dial, named by its reading (${imgs.length}), the frame control and the Play toggle (named Play) in the card's tree`,
          )
          // the frame control's fieldset is no group of its own (review 1 of the fix round: an unnamed group stood before
          // the named radiogroup)
          ctx.check(!/- group:?\s*\n\s*- radiogroup "Pañcāṅga Orrery frame"/.test(ax), `T-A11Y ${f}: no unnamed group before the frame's radiogroup`)
        }
        // the dial's Tab stop points at the card's spoken list with `aria-details`, never `aria-describedby` (INSTRUMENTS
        // T1-01 Accessibility; IK.md §11): the browser relates the two, and the list is in the accessibility tree, a line
        // at a time (review 1 of wave 3: a hidden paragraph copying the list described it)
        const det = await page.evaluate((v) => {
          const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
          const card = root?.querySelector('[data-inst="orrery"]')
          const at = [...document.querySelectorAll('[data-inst="orrery"]')].indexOf(card)
          const hit = card?.querySelector('[data-hit="dial"]')
          const list = card?.querySelector('.inst-spoken')
          return { at, details: hit?.getAttribute('aria-details') ?? null, list: list?.id ?? null, described: [...(card?.querySelectorAll('[aria-describedby]') ?? [])].length, hidden: [...(card?.querySelectorAll('p[hidden]') ?? [])].length }
        }, VIEW)
        const cdp = await page.context().newCDPSession(page)
        let related = null
        try {
          const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
          const card = (await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-inst="orrery"]' })).nodeIds[det.at]
          const hit = card ? (await cdp.send('DOM.querySelector', { nodeId: card, selector: '[data-hit="dial"]' })).nodeId : 0
          const list = card ? (await cdp.send('DOM.querySelector', { nodeId: card, selector: '.inst-spoken' })).nodeId : 0
          if (hit && list) {
            const want = (await cdp.send('DOM.describeNode', { nodeId: list })).node.backendNodeId
            const ax = (await cdp.send('Accessibility.getPartialAXTree', { nodeId: hit, fetchRelatives: false })).nodes[0]
            const rel = (ax?.properties ?? []).find((x) => x.name === 'details')?.value?.relatedNodes ?? []
            related = rel.some((x) => x.backendDOMNodeId === want)
          }
        } finally {
          await cdp.detach().catch(() => undefined)
        }
        const tree = await spokenInTree(ctx, ID)
        const flat = (x) => x.replace(/\s+/g, ' ').trim()
        const whole = !!tree && tree.lines !== null && tree.lines.length === tree.want.length && tree.want.every((l, i) => flat(l) === flat(tree.lines[i] ?? ''))
        ctx.check(
          !!det.list && det.details === det.list && det.described === 0 && det.hidden === 0 && related === true && whole,
          `T-A11Y: the dial's Tab stop has the card's spoken list as its details (aria-details ${det.details}, the list ${det.list}; the browser's details relation ${related}), no aria-describedby in the card (${det.described}) and no hidden copy (${det.hidden}); the list in the tree, ${tree?.lines?.length ?? 0} of its ${tree?.want.length ?? 0} lines reached`,
        )
      }
      await toFrame(ctx, 'Sky')
    }
    await key(ctx, 's')
    await page.waitForTimeout(700)
    ctx.check((await companion(ctx)).frame === 'Sun', 'S turns the dial to the Sun frame')
    await key(ctx, 's')
    await page.waitForTimeout(700)
    ctx.check((await companion(ctx)).frame === 'Sky', 'S turns it back to the Sky frame')
  })

  await ctx.step('Pañcāṅga Orrery: an unknown birth time (S15-A6): the janma outlines, no Lagna, no noon value; R-Q, a new tab at the defaults', async () => {
    // R-Q: the tab this one opens from stands in the Sun frame at a moved instant with a ring focused; the new tab's
    // Orrery opens at the defaults all the same (review 1 of the fix round: the new tab was made with the first at them)
    await ctx.setWindow(1440, 900)
    await toPanchanga(ctx)
    await toFrame(ctx, 'Sun')
    await key(ctx, 'ArrowRight')
    // ↓ ↓: the sign ring, then the nakṣatra ring, whose limb rows are marked (the first ↓ marks no row)
    await key(ctx, 'ArrowDown')
    await key(ctx, 'ArrowDown')
    const from = { frame: (await companion(ctx)).frame, line1: (await dial(ctx)).lines['1'], sel: (await dial(ctx)).sel.length, fx: Object.values((await companion(ctx)).rows).filter((r) => r.fx).length }
    await newChart(ctx, {
      name: UNKNOWN,
      date: '23 aug 1987',
      place: 'Chennai',
      tz: 'Asia/Kolkata',
      acc: 'unknown',
    })
    await toPanchanga(ctx)
    {
      const c = await companion(ctx)
      const l1 = (await dial(ctx)).lines['1']
      const sc = await scopeOf(ctx)
      const fx = Object.values(c.rows).filter((r) => r.fx).length
      const sel = (await dial(ctx)).sel.length
      ctx.check(
        from.frame === 'Sun' && !/ now /.test(` ${from.line1 ?? ''} `) && from.sel > 0 && from.fx > 0 && c.frame === 'Sky' && / now /.test(` ${l1 ?? ''} `) && c.today === 'true' && sc === 'Day' && sel === 0 && fx === 0,
        `R-Q: a new tab's Orrery opens at the defaults, the Sky frame, now, the Day scope, no ring focused (${c.frame}, “${l1}”, Today ${c.today}, ${sc}, ${sel} cells and ${fx} rows focused), the tab it opened from in the Sun frame at a moved instant with a ring focused (${from.frame}, “${from.line1}”, ${from.sel} cells and ${from.fx} rows)`,
      )
    }
    const want = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      const r = await api.computeChart({
        input: file.input,
        settings,
        opts: {},
      })
      return r.ok ? [...new Set(r.value.unknownTime.moonNakshatras.map((a) => a.value))].sort((a, b) => a - b) : null
    }, UNKNOWN)
    const d = await dial(ctx)
    const got = [...new Set(d.janma.map((j) => j.i))].sort((a, b) => a - b)
    const dashed = d.janma.every((j) => j.dashed === (want?.length ?? 0) >= 2)
    ctx.check(
      !!want && JSON.stringify(got) === JSON.stringify(want) && dashed,
      `the janma outlines are the unknownTime.moonNakshatras entries (${got.join(', ')} vs ${want?.join(', ')}), ${(want?.length ?? 0) >= 2 ? 'dashed with the Varies mark' : 'plain'} (${d.janma.map((j) => (j.dashed ? 'dashed' : 'plain')).join(', ')})`,
    )
    ctx.check(d.lagna === 0 && d.hands === 2, `no Lagna tick (${d.lagna}); only the instant's two hands (${d.hands}), no noon Moon hand`)
    const vyWant = (want?.length ?? 0) >= 2 ? [...want.map(String), 'legend'].sort() : []
    ctx.check(
      JSON.stringify(d.vy) === JSON.stringify(vyWant),
      `the Varies mark under each candidate's label and the legend's janma (${d.vy.join(', ') || 'none'} vs ${vyWant.join(', ') || 'none'}; review 3: the outlines were dashed with no Varies mark)`,
    )
    for (const t of ['parchment-light', 'parchment-dark']) {
      await ctx.setTheme(t)
      await settled(ctx, ID)
      await ctx.shot(`orrery-unknown-${t.replace('parchment-', '')}-card`, page.locator(`${VIEW} .pv-dial`))
    }
    await ctx.setTheme('parchment-light')
    await noNoonValues(ctx, ID, [CARD, `${VIEW} .pv-comp`, 'aside.inspector'], { focus: () => insFocus(ctx) })
    // the focus let go, so the state coverage's unknown time enters the tab as it was
    await insLetGo(ctx)
    await devStrings(ctx, ID)
    await chartTab(ctx, startedOn).click()
    await toPanchanga(ctx)
    // the tab the new one opened from, back to the Sky frame at now with no ring focused
    await toFrame(ctx, 'Sky')
    await key(ctx, 'n')
    if (Object.values((await companion(ctx)).rows).some((r) => r.fx)) await key(ctx, 'Escape')
  })

  await ctx.step('Pañcāṅga Orrery: R-Q, the Day’s frame and instant are the tab’s (a view switch, another tab, back); an instant moved by another view (R21)', async () => {
    await ctx.setWindow(1440, 900)
    await toPanchanga(ctx)
    await key(ctx, 'n')
    await toFrame(ctx, 'Sun')
    await key(ctx, 'ArrowRight')
    const a0 = { frame: (await companion(ctx)).frame, at: instantOf((await dial(ctx)).lines['1']) }
    await ctx.openTab('Overview')
    await toPanchanga(ctx)
    const a1 = { frame: (await companion(ctx)).frame, at: instantOf((await dial(ctx)).lines['1']) }
    ctx.check(a0.frame === 'Sun' && a1.frame === 'Sun' && a1.at === a0.at, `R-Q: the Sun frame and the moved instant kept over a view switch (${a1.frame}, “${a1.at}”; were ${a0.frame}, “${a0.at}”)`)
    await chartTab(ctx, UNKNOWN).click()
    await toPanchanga(ctx)
    const b = { frame: (await companion(ctx)).frame, line1: (await dial(ctx)).lines['1'], today: (await companion(ctx)).today }
    ctx.check(b.frame === 'Sky' && / now /.test(` ${b.line1 ?? ''} `) && b.today === 'true', `R-Q: another tab's Orrery stands at its own defaults, the Sky frame at now (${b.frame}, “${b.line1}”, Today ${b.today})`)
    await chartTab(ctx, startedOn).click()
    await toPanchanga(ctx)
    const a2 = { frame: (await companion(ctx)).frame, at: instantOf((await dial(ctx)).lines['1']) }
    ctx.check(a2.frame === 'Sun' && a2.at === a0.at, `R-Q: back on the tab, its Sun frame and its instant (${a2.frame}, “${a2.at}”)`)
    await toFrame(ctx, 'Sky')
    // R21: a date asked for by its date, then the tab instant moved to now by another view (Transits' N): back in
    // Pañcāṅga the record holding now is asked for and drawn, never a readout pending with nothing asked (review 2)
    await setDate(ctx, '2026-12-20')
    await ctx.openTab('Transits')
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
    await page.keyboard.press('n')
    await page.waitForTimeout(300)
    await toPanchanga(ctx)
    const r = { line1: (await dial(ctx)).lines['1'], c: await companion(ctx) }
    ctx.check(/ now /.test(` ${r.line1 ?? ''} `) && r.c.today === 'true' && r.c.date !== '2026-12-20', `R21: Transits' N moves the tab instant to now and the Pañcāṅga view follows it (“${r.line1}”; the date field ${r.c.date}, Today ${r.c.today})`)
  })

  await ctx.step(
    'Pañcāṅga Orrery: the Year scope (IN-orrery §13; IR-PA3 §4.2): Y, the spiral and the month table (T-TRAD, T-EQ, T-LINK both ways), ↑/↓, `[` / `]`, S, R-Q, every label and margin placed in Latin and Devanagari, shots',
    async () => {
      await ctx.setWindow(1440, 900)
      await freezeAt(ctx, YEAR.at)
      try {
        await toPanchanga(ctx)
        await toFrame(ctx, 'Sky')
        await setPlace(ctx, YEAR.place)
        await key(ctx, 'n')
        const dayFacts = await year(ctx)
        await key(ctx, 'y')
        await yearSettled(ctx)
        const y = await year(ctx)
        const d = await dial(ctx)
        console.log(`S15 year: ${JSON.stringify({ lines: d.lines, flags: d.flags, labels: y.labels, callouts: y.callouts, rows: y.rows, status: y.status, caption: y.caption })}`)
        ctx.check(
          y.scope === 'Year' && y.frameControl === 'disabled' && dayFacts.frameControl === 'live' && y.hands === 0,
          `Y turns the card to the Year scope (${y.scope}); the frame control kept in place, disabled (${dayFacts.frameControl} → ${y.frameControl}); no hand drawn (${y.hands})`,
        )
        ctx.check(y.scopeX !== null && y.scopeX === dayFacts.scopeX, `the Day · Year control does not move with the scope (x ${dayFacts.scopeX} in Day, ${y.scopeX} in Year; review 1: it moved 93 px)`)
        const axChecked = await page.locator(VIEW).getByRole('radiogroup', { name: 'Pañcāṅga Orrery frame' }).getByRole('radio', { checked: true }).count()
        ctx.check(
          y.frameChecked === 0 && axChecked === 0 && dayFacts.frameChecked === 1,
          `in Year no frame option is checked, in the DOM (${y.frameChecked}) or the accessibility tree (${axChecked}); in Day one (${dayFacts.frameChecked}) (review 2: Sky read as checked)`,
        )
        ctx.check(
          !y.arrows && y.caption === '2026-03-19 06:53 IST to 2027-04-07 05:21 IST · 13 lunations',
          `no U+2192 in the card or the month table (ruling W3: ${y.arrows ? 'one stands' : 'none'}); the caption “${y.caption}”`,
        )
        const yr = await registry(ctx, ID)
        ctx.check(
          yr.counts?.spiralOff === 0 && (yr.counts?.spiralRead ?? 0) > 400,
          `the spiral's own check: ${yr.counts?.spiralRead} points read on both axes (t within 1 s, angle within 0.01°), ${yr.counts?.spiralOff} off`,
        )
        const miss = linesDiffer(YEAR.lines, d.lines)
        ctx.check(
          miss.length === 0 && !d.lines['5'],
          `each line is the engine's at ${YEAR.place} ${YEAR.at} in one of its forms, line 5 empty (${miss.join('; ') || Object.values(d.lines).join(' / ')})`,
        )
        ctx.check(JSON.stringify(d.flags) === JSON.stringify(YEAR.flags), `T-EQ: line 3 names the engine's adhika month and line 4 no kṣaya month (${d.flags.join(' ')} vs ${YEAR.flags.join(' ')})`)
        const n = YEAR.rows.length
        ctx.check(
          y.spokes === 12 && y.runs.length === n - 1 && JSON.stringify(y.adhika) === JSON.stringify([YEAR.adhika]) && y.newMoons === n + 1 && y.instant === 1,
          `the spiral: 12 saṃkrānti spokes (${y.spokes}), a run for each of the ${n - 1} other months (${y.runs.length}), the adhika month's double stroke (${y.adhika.join(', ')}), ${n + 1} new moons (${y.newMoons}), the instant (${y.instant})`,
        )
        // T-TRAD and T-EQ: the table before the day scroll, a row for each engine month, each named as the spiral labels it
        ctx.check(
          JSON.stringify(y.rows) === JSON.stringify(YEAR.rows) && y.tableFirst,
          `T-TRAD: the month table stands before the day scroll (${y.tableFirst}) with the engine's ${n} months (${y.rows.join(', ')})`,
        )
        const unlike = y.rows.flatMap((name, i) => (y.labels[i] === name ? [] : [`${i}: row ${name}, label ${y.labels[i] ?? 'none'}`]))
        ctx.check(unlike.length === 0, `T-EQ: each month's label on the spiral is its row's name${unlike.length ? ` (${unlike.join('; ')})` : ''}`)
        ctx.check(
          y.status[YEAR.adhika] === YEAR.status && YEAR.callout.test(y.callouts[YEAR.adhika] ?? '') && Object.keys(y.callouts).join() === String(YEAR.adhika),
          `the adhika row's status “${y.status[YEAR.adhika]}” and its callout “${y.callouts[YEAR.adhika] ?? 'none'}”, the only callout (${Object.keys(y.callouts).join(', ')})`,
        )
        const noneWant = YEAR.rows.map((_, i) => (i === YEAR.adhika ? ['No saṃkrānti in this lunation: adhika', null] : [null, 'One saṃkrānti in this lunation: neither adhika nor kṣaya']))
        ctx.check(
          JSON.stringify(y.none) === JSON.stringify(noneWant),
          `the adhika row's Saṃkrānti cell and each ordinary row's Status cell are the None token with its title (${JSON.stringify(y.none[YEAR.adhika])}, ${JSON.stringify(y.none[0])})`,
        )
        ctx.check(
          y.insets.every((x) => Number.isFinite(x) && Math.abs(x - y.insets[0]) <= 0.5),
          `the caption, the header and the month names start at one inset (${y.insets.join(', ')} px; review 1: the names stood 4 px right)`,
        )
        const tl = await page.evaluate(tableLines, [VIEW, true])
        ctx.check(
          !!tl && tl.rows === n && tl.tall.length === 0 && tl.broken.length === 0 && tl.over !== null && tl.over <= 0.5 && tl.apart.length === 0,
          `1440: each ordinary month row one line high, no date, time or status part broken (${tl ? [...tl.tall, ...tl.broken.map((b) => `“${b}” broken`)].join('; ') || 'none' : 'no table'}), the table within the panel's bleed (${tl?.over ?? 'no'} px past it), every cell a table cell abutting the one before (${tl?.apart.join('; ') || 'none apart'})`,
        )
        ctx.check(
          JSON.stringify(y.cur) === JSON.stringify([YEAR.adhika]) && y.curFrame?.lines === 2 && !y.curFrame.bar && y.day.length === 0,
          `the instant's month row marked current, framed above and below (${y.cur.join(', ')}; ${y.curFrame?.lines} lines), no other day month marked (${y.day.join(', ') || 'none'})`,
        )
        ctx.check(frameOnRules(y.curFrame), `1440: ${frameWords(y.curFrame)}`)
        const dw = await frameDrawn(ctx)
        ctx.check(!!dw && dw.top.length === 0 && dw.foot.length === 0, `1440: ${drawnWords(dw)}`)
        await ctx.shot('orrery-year-table-cur', page.locator(`${VIEW} .orr-yt`))
        // T-LINK: a row hovered washes its run on the spiral; a label hovered marks its row
        await page.locator(`${VIEW} .orr-yt tr[data-month="5"]`).hover()
        await page.waitForFunction((s) => !!document.querySelector(`${s} .orr-yr-rv[data-sel]`), SVG, { timeout: 5000 }).catch(() => undefined)
        const h1 = await year(ctx)
        ctx.check(JSON.stringify(h1.rv) === '[5]' && JSON.stringify(h1.rowRv) === '[]', `T-LINK: the ${YEAR.rows[5]} row hovered washes its run on the spiral (${h1.rv.join(', ') || 'none'})`)
        await page.mouse.move(2, 2)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        const lab = await page.locator(`${SVG} text[data-role="yr-label"][data-month="8"]`).first().boundingBox()
        if (lab) await page.mouse.move(lab.x + lab.width / 2, lab.y + lab.height / 2)
        await page
          .waitForFunction((v) => !![...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)?.querySelector('.orr-yt tr.rv'), VIEW, { timeout: 5000 })
          .catch(() => undefined)
        const h2 = await year(ctx)
        ctx.check(
          !!lab && JSON.stringify(h2.rowRv) === '[8]' && JSON.stringify(h2.rv) === '[8]',
          `T-LINK: the ${YEAR.rows[8]} label hovered marks its row (${h2.rowRv.join(', ') || 'none'}) and washes its run (${h2.rv.join(', ') || 'none'})`,
        )
        // the REVEALed row in the hover wash, as the prototype's `.ytable tr.rv`, with no bar (review 1 of the fix round:
        // the accent wash and accent bar were the prototype's selection)
        const rvRow = await page.evaluate((v) => {
          const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
          const row = root?.querySelector('.orr-yt tr.rv')
          const probe = document.createElement('div')
          probe.style.backgroundColor = 'var(--bg-hover)'
          root?.appendChild(probe)
          const hover = getComputedStyle(probe).backgroundColor
          probe.remove()
          return { bg: row ? getComputedStyle(row).backgroundColor : null, shadow: row ? getComputedStyle(row).boxShadow : null, hover }
        }, VIEW)
        ctx.check(rvRow.bg === rvRow.hover && rvRow.shadow === 'none', `the REVEALed month row in the hover wash (${rvRow.bg} against --bg-hover ${rvRow.hover}), no bar (box-shadow ${rvRow.shadow})`)
        await page.mouse.move(2, 2)
        await page.waitForTimeout(200)
        const h3 = await year(ctx)
        ctx.check(h3.rv.length === 0 && h3.rowRv.length === 0, `the pointer gone, no run washed (${h3.rv.join(', ') || 'none'}) and no row marked (${h3.rowRv.join(', ') || 'none'})`)
        // ↑ / ↓: the first press focuses the instant's month, the next the month after; the row marked `.fx`
        await key(ctx, 'ArrowDown')
        const f1 = await year(ctx)
        ctx.check(
          JSON.stringify(f1.cur) === JSON.stringify(f1.rowFx) && f1.curFrame?.lines === 2 && f1.curFrame.bar && frameOnRules(f1.curFrame),
          `the first ↓ keeps the current month's frame under the focus rule (${f1.curFrame?.lines} lines, the rule ${f1.curFrame?.bar ? 'drawn' : 'absent'}; review 1: the rule replaced it); ${frameWords(f1.curFrame)}`,
        )
        const dwf = await frameDrawn(ctx)
        ctx.check(!!dwf && dwf.top.length === 0 && dwf.foot.length === 0, `under the focus rule, ${drawnWords(dwf)}`)
        const fxGap = await page.evaluate(barGap, [VIEW, '.orr-yt tr.fx', 'th'])
        ctx.check(fxGap !== null && fxGap >= 4, `a focused row's rule stands in the gutter, its first glyph ≥ 4 px after it (${fxGap} px; review 2: the rule lay over the first letter)`)
        ctx.check(
          JSON.stringify(f1.washW.sel) === '["1px"]' && JSON.stringify(h1.washW.rv) === '["7px"]',
          `on the spiral the focus is drawn as 1 px edges (${f1.washW.sel.join()}) and the REVEAL as a 7 px wash (${h1.washW.rv.join()}): told apart by form, not tint alone (review 2)`,
        )
        await ctx.shot('orrery-year-table-cur-fx', page.locator(`${VIEW} .orr-yt`))
        await key(ctx, 'ArrowDown')
        const f2 = await year(ctx)
        await key(ctx, 'ArrowUp')
        const f3 = await year(ctx)
        ctx.check(
          JSON.stringify([f1.sel, f1.rowFx, f2.sel, f2.rowFx, f3.sel, f3.rowFx]) === JSON.stringify([[2], [2], [3], [3], [2], [2]]),
          `↓ focuses the instant's month, ↓ the next, ↑ back, each washed and its row marked (${[f1, f2, f3].map((f) => `${f.sel.join()}/${f.rowFx.join()}`).join(' → ')})`,
        )
        // Escape clears the month focus, and so does the focus leaving the dial (review 1 of the fix round: only a change
        // of scope or record cleared it)
        await key(ctx, 'Escape')
        const f4 = await year(ctx)
        await key(ctx, 'ArrowDown')
        await page.locator(`${VIEW} .pv-place input[role="combobox"]`).focus()
        await settledFull(ctx)
        const f5 = await year(ctx)
        ctx.check(
          f4.sel.length === 0 && f4.rowFx.length === 0 && f5.sel.length === 0 && f5.rowFx.length === 0 && (await scopeOf(ctx)) === 'Year',
          `Escape clears the month focus (focus ${f4.sel.join() || 'none'}, row ${f4.rowFx.join() || 'none'}), and so does the focus leaving the dial (${f5.sel.join() || 'none'}, ${f5.rowFx.join() || 'none'}); the scope stays Year`,
        )
        // S in Year: the scope stays, drawn in the sky frame
        await key(ctx, 's')
        ctx.check((await scopeOf(ctx)) === 'Year' && (await year(ctx)).spokes === 12, 'S in Year keeps the scope (drawn in the sky frame)')
        // ] and [: PA3's own new moons
        for (const [k, want] of [
          [']', YEAR.next],
          ['[', YEAR.prev],
        ]) {
          await key(ctx, k)
          await page
            .waitForFunction(([s, at]) => [...document.querySelectorAll(`${s} text.orr-ro[data-line="2"]`)].some((t) => (t.textContent ?? '').startsWith(at)), [SVG, want.at], { timeout: 10_000 })
            .catch(() => undefined)
          await settledFull(ctx)
          const dk = await dial(ctx)
          const yk = await year(ctx)
          // (the line's longest form that fits: `instant` goes first, the day's month after it)
          const l2 = dk.lines['2'] ?? ''
          ctx.check(
            (l2.startsWith(`${want.at} · instant · ${want.name} · `) || l2.startsWith(`${want.at} · ${want.name} · `)) &&
              JSON.stringify(yk.cur) === JSON.stringify([want.month]) &&
              JSON.stringify(yk.day) === JSON.stringify(want.day),
            `${k} lands on the new moon ${want.at}, ${want.name}'s start (“${dk.lines['2']}”; row ${yk.cur.join(', ')} current, ${yk.day.join(', ') || 'no'} row the day's month by sunrise)`,
          )
          if (k !== ']') continue
          await ctx.shot('orrery-year-newmoon-day-card', page.locator(`${VIEW} .pv-dial`))
          // ← / → in Year, an hour each (review 3: never pressed in Year): ← back across the new moon into the month
          // before, its row current and no day clause; → forward onto the new moon again, `]`'s line and rows
          const hops = []
          for (const [a, w] of [
            ['ArrowLeft', YEAR.hourBack],
            ['ArrowRight', YEAR.next],
          ]) {
            const was = await liveText(ctx)
            await key(ctx, a)
            await page
              .waitForFunction(([s, at]) => [...document.querySelectorAll(`${s} text.orr-ro[data-line="2"]`)].some((t) => (t.textContent ?? '').startsWith(at)), [SVG, w.at], { timeout: 10_000 })
              .catch(() => undefined)
            await settledFull(ctx)
            const l2 = (await dial(ctx)).lines['2'] ?? ''
            const yh = await year(ctx)
            // the move says the month it reaches (`yearMoveWords`), never the Day's limbs (review 1 of wave 3: no check
            // read the Year's announcement)
            const into = `${w.at}: into ${YEAR.rows[w.month]}`
            const said = await liveSaid(ctx, was, `${w.at}: `)
            const ok =
              (l2.startsWith(`${w.at} · instant · ${w.name} · `) || l2.startsWith(`${w.at} · ${w.name} · `)) &&
              JSON.stringify(yh.cur) === JSON.stringify([w.month]) &&
              JSON.stringify(yh.day) === JSON.stringify(w.day) &&
              (said === into || said.startsWith(`${into}; `))
            hops.push({ ok, words: `${a === 'ArrowLeft' ? '←' : '→'} “${l2}” (row ${yh.cur.join(', ')} current, ${yh.day.join(', ') || 'no'} row the day's month; said “${said}”)` })
          }
          ctx.check(hops.every((h) => h.ok), `← / → in Year move the instant an hour across the new moon and back, line 2, the current row and the month said with it: ${hops.map((h) => h.words).join('; ')}`)
        }
        await key(ctx, 'n')
        await settledFull(ctx)
        // Space plays and pauses in Year as in Day; ⇧→ / ⇧← the same clock time a civil day later and back; Copy as text
        // is the Year's spoken list (IN-orrery §13.4, §13.5; review 2: the Year step pressed none of them)
        const l2Of = async () => (await dial(ctx)).lines['2'] ?? ''
        const at = (l) => /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/.exec(l)?.slice(1) ?? [null, null]
        const q0 = await l2Of()
        const pp0 = (await companion(ctx)).playing
        await page.locator(`${SVG} [data-hit="dial"]`).focus()
        await page.keyboard.press(' ')
        await page.waitForTimeout(1200)
        const pp1 = (await companion(ctx)).playing
        await page.keyboard.press(' ')
        await settledFull(ctx)
        const pp2 = (await companion(ctx)).playing
        const q1 = await l2Of()
        ctx.check(
          pp0 === 'false' && pp1 === 'true' && pp2 === 'false' && at(q1)[0] !== at(q0)[0],
          `Space in Year plays (${pp0} → ${pp1}) and pauses (${pp2}), the instant moved (“${q0}” → “${q1}”)`,
        )
        await key(ctx, 'n')
        await settledFull(ctx)
        const s0 = at(await l2Of())
        await key(ctx, 'Shift+ArrowRight')
        await settledFull(ctx)
        const s1 = at(await l2Of())
        await key(ctx, 'Shift+ArrowLeft')
        await settledFull(ctx)
        const s2 = at(await l2Of())
        const dayMs = (d) => (d ? Date.parse(`${d}T00:00:00Z`) : NaN)
        ctx.check(
          dayMs(s1[0]) - dayMs(s0[0]) === 86_400_000 && s1[1] === s0[1] && JSON.stringify(s2) === JSON.stringify(s0),
          `⇧→ in Year: the same clock time on the next civil day (${s0.join(' ')} → ${s1.join(' ')}), ⇧← back (${s2.join(' ')})`,
        )
        await copyFromRest(ctx)
        // T-IDLE in Year (the clock frozen, so nothing moves with it), once Copy as text is back at rest
        await page.mouse.move(2, 2)
        await page.waitForFunction((k) => ![...document.querySelectorAll(`[data-inst="${k}"] .inst-btn[data-state]`)].some((b) => b.getAttribute('data-state') !== 'idle'), ID, { timeout: 10000 })
        await idle(ctx, ID)
        await key(ctx, 'n')
        // every label and callout placed, nothing overlapping or crossing, in both themes and widths and under Devanagari
        for (const w of [1440, 1280]) {
          await ctx.setWindow(w, 900)
          await yearSettled(ctx)
          for (const t of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(t)
            await settled(ctx, ID)
            const r = await registry(ctx, ID)
            ctx.check(
              r.counts?.yearLabelsLeft === 0 && r.counts?.calloutsLeft === 0 && r.overlaps === 0 && r.crossings === 0 && r.clipped === 0 && r.problems.length === 0,
              `${w} ${t}: every month label and margin callout placed (${r.counts?.yearLabelsLeft} and ${r.counts?.calloutsLeft} left), no overlap (${r.overlaps}), crossing (${r.crossings}), clip (${r.clipped}) or other problem${r.problems.length ? ` (${r.problems.slice(0, 4).join('; ')})` : ''}`,
            )
            if (t === 'parchment-light') {
              const tw = await page.evaluate(tableLines, [VIEW, w === 1440])
              ctx.check(
                !!tw && tw.rows === n && tw.tall.length === 0 && tw.broken.length === 0 && tw.over !== null && tw.over <= 0.5 && tw.apart.length === 0,
                `${w}: each ordinary month row one line high${w === 1440 ? '' : ' (the row whose date carries its year may take two)'}, no date, time or status part broken (${tw ? [...tw.tall, ...tw.broken.map((b) => `“${b}” broken`)].join('; ') || 'none' : 'no table'}; review 2: at 1280 every row wrapped), the table within the panel's bleed (${tw?.over ?? 'no'} px past it; fix round 2: 8 px at 1280), every cell a table cell abutting the one before (${tw?.apart.join('; ') || 'none apart'})`,
              )
              const fr = (await year(ctx)).curFrame
              ctx.check(fr?.lines === 2 && frameOnRules(fr), `${w}: ${frameWords(fr)}`)
              const dwr = await frameDrawn(ctx)
              ctx.check(!!dwr && dwr.top.length === 0 && dwr.foot.length === 0, `${w}: ${drawnWords(dwr)}`)
              if (w === 1280) await ctx.shot('orrery-year-1280-table', page.locator(`${VIEW} .orr-yt`))
              // the rule line at rest names its rule on the ladder's rung (INSTRUMENTS §1.9; SCOPE C72; review 2)
              const rl = await ruleLineSet(page, ID)
              const rg = await ruleRung(ctx, YEAR_RULE)
              const rr = ruleRungProblem(rg, YEAR_RULE)
              ctx.check(rr === null, `${w} Year: the rule line at rest names its rule in C72's order, as the kit's ladder reads it (“${rl}”; ${rungWords(rg)}${rr ? `: ${rr}` : ''})`)
            }
            await ctx.shot(`orrery-year-${w}-${t.replace('parchment-', '')}`)
            await ctx.shot(`orrery-year-${w}-${t.replace('parchment-', '')}-card`, page.locator(`${VIEW} .pv-dial`))
          }
          await ctx.setTheme('parchment-light')
        }
        // the month focus is its record's (review 3: the table kept a bare index across a change of record and marked
        // that month of the new year focused while the spiral marked none): ↓ focuses the instant's month on both in
        // 2026, and on neither once `n` moves to 2018, the dial holding the focus throughout (the focus leaving the dial
        // clears it too, review 1 of the fix round)
        await key(ctx, 'ArrowDown')
        const fx26 = await year(ctx)
        // 2018, a Metonic Adhika Jyeṣṭha year: every label and callout placed too
        await freezeAt(ctx, YEAR.also)
        await key(ctx, 'n')
        await captionFrom(ctx, '2018-')
        const fx18 = await year(ctx)
        const held = await page.evaluate((s) => document.activeElement === document.querySelector(`${s} [data-hit="dial"]`), SVG)
        ctx.check(
          JSON.stringify([fx26.sel, fx26.rowFx]) === '[[2],[2]]' && fx18.sel.length === 0 && fx18.rowFx.length === 0 && held,
          `the month focus is its record's: in 2026 on the spiral (${fx26.sel.join() || 'none'}) and in the table (${fx26.rowFx.join() || 'none'}); after n to 2018 on neither (${fx18.sel.join() || 'none'}, ${fx18.rowFx.join() || 'none'}), the dial ${held ? 'holding' : 'not holding'} the focus`,
        )
        for (const w of [1440, 1280]) {
          await ctx.setWindow(w, 900)
          await yearSettled(ctx)
          const r = await registry(ctx, ID)
          const y18 = await year(ctx)
          ctx.check(
            y18.rows.includes('Adhika Jyeṣṭha') && r.counts?.yearLabelsLeft === 0 && r.counts?.calloutsLeft === 0 && r.overlaps === 0 && r.crossings === 0 && r.problems.length === 0,
            `${w} 2018 (${y18.rows.filter((x) => x.startsWith('Adhika')).join(', ')}): every month label and margin callout placed (${r.counts?.yearLabelsLeft} and ${r.counts?.calloutsLeft} left), no overlap (${r.overlaps}) or crossing (${r.crossings})${r.problems.length ? ` (${r.problems.slice(0, 4).join('; ')})` : ''}`,
          )
          if (w === 1440) await ctx.shot('orrery-year-2018-card', page.locator(`${VIEW} .pv-dial`))
        }
        // a change of record by `]` and `[` across the year's end: ↓ focuses 2018's instant's month; from its last month
        // `]` lands on the year's end, the 2019 record's first new moon, where no month is focused; `[` lands back on
        // 2018's last month start, its focus on both again
        await key(ctx, 'ArrowDown')
        const fa = await year(ctx)
        await freezeAt(ctx, YEAR.lastMonth)
        await key(ctx, 'n')
        await yearSettled(ctx)
        const fb = await year(ctx)
        await key(ctx, ']')
        await captionFrom(ctx, '2019-')
        const fc = await year(ctx)
        await key(ctx, '[')
        await captionFrom(ctx, '2018-')
        const fd = await year(ctx)
        ctx.check(
          fa.sel.length === 1 &&
            [fa, fb, fd].every((f) => JSON.stringify([f.sel, f.rowFx]) === JSON.stringify([fa.sel, fa.sel])) &&
            fc.sel.length === 0 &&
            fc.rowFx.length === 0,
          `the month focus across the year's end: ↓ in 2018 (${fa.sel.join()}/${fa.rowFx.join()}), kept in its last month (${fb.sel.join()}/${fb.rowFx.join()}); ] into 2019 on neither (${fc.sel.join() || 'none'}/${fc.rowFx.join() || 'none'}); [ back to 2018 on both (${fd.sel.join()}/${fd.rowFx.join()})`,
        )
        // C21 (IN-orrery §13.3; review 3: a label left out was only counted): in 1982, at the three sizes (1366 × 768
        // added in review 1 of the fix round, a body the unit sweep does not measure), line 5 and the
        // dial's name name a text exactly when the drawing leaves one out, Pauṣa's label in these words; Copy as text is
        // the spoken list, the note with it. (The unit tests' text measure leaves Pauṣa out at 1280 × 800; the app's
        // faces placed it across the Makara–Kumbha spoke in run S15-year-fix3-r1, so this check may hold with none left.)
        await freezeAt(ctx, YEAR.kshaya.at)
        await key(ctx, 'n')
        await captionFrom(ctx, '1982-')
        for (const [w, h] of [
          [1280, 800],
          [1366, 768],
          [1440, 900],
        ]) {
          await ctx.setWindow(w, h)
          await yearSettled(ctx)
          const r = await registry(ctx, ID)
          const l5 = (await dial(ctx)).lines['5'] ?? ''
          const name = (await page.locator(`${SVG} [data-hit="dial"]`).getAttribute('aria-label')) ?? ''
          const drawn = await page.locator(`${SVG} text[data-role="yr-label"][data-month="${YEAR.kshaya.month}"]`).count()
          const left = (r.counts?.yearLabelsLeft ?? 0) + (r.counts?.calloutsLeft ?? 0)
          const noted = l5 !== '' && name.includes('. Not drawn on the spiral, no place clear of the other texts and strokes: ')
          ctx.check(
            left > 0 ? noted && (drawn > 0 || (YEAR.kshaya.line5.includes(l5) && name.includes(YEAR.kshaya.words))) : drawn > 0 && l5 === '' && !name.includes('Not drawn'),
            `C21, 1982 at ${w} × ${h}: ${left} text${left === 1 ? '' : 's'} left out (Pauṣa's label drawn in ${drawn} texts); line 5 “${l5}”; the dial's name ${noted ? 'names them' : 'names none'}`,
          )
          // the spokes whole, every label and callout on its knock-out chip, and the texts standing across another
          // month's spoke listed (IN-orrery §13.3, C41; review 1 of the fix round: the app's faces were never swept)
          const sp = await page.evaluate(yearSpokeFacts, [SVG, VIEW, YEAR.kshaya.month])
          console.log(`S15 1982 at ${w} × ${h}, texts across a spoke other than their own: ${sp.across.map((x) => `${x.k} “${x.text}” over spoke ${x.spokes.join(', ')}${x.chipped ? '' : ' (no chip)'}`).join('; ') || 'none'}`)
          ctx.check(
            sp.spokes.length === 12 && sp.spokes.every((m) => m === 1) && sp.chips === sp.texts && sp.across.every((x) => x.chipped),
            `1982 at ${w} × ${h}: twelve whole spokes (${sp.spokes.join(' ')} segments), a chip under each of the ${sp.texts} labels and callouts (${sp.chips}), and every text across a spoke on its chip (${sp.across.length} across: ${sp.across.map((x) => x.k).join(', ') || 'none'})`,
          )
          ctx.check(sp.stubs.length === 0, `1982 at ${w} × ${h}: no piece of a spoke shorter than 8 px left between two chips or a chip and the spoke's end (${sp.stubs.join('; ') || 'none'})`)
          // ruling C35: the kṣaya month's titles end in the calendar lines' sentence (review 1 of the fix round)
          const C35 = 'Two saṃkrāntis fall in this lunar month, so it is the kṣaya māsa; the name Māgha is dropped from the year (almanacs differ in which name they drop).'
          const ksOff = sp.ksTitles.filter(([what, t]) => t !== null || what !== 'label' ? !t?.endsWith(C35) || /kṣaya follows/.test(t) : false)
          ctx.check(ksOff.length === 0, `1982 at ${w} × ${h}: the kṣaya month's titles end in ruling C35's sentence (${sp.ksTitles.map(([what, t]) => `${what}: ${t === null ? 'none' : t.endsWith(C35) ? 'C35' : `“${t}”`}`).join('; ')})`)
          // the month table's box holds the table: a 13-month year fills it, never past it (R-R)
          ctx.check(!!sp.box && sp.box.h <= sp.box.min + 0.5, `1982 at ${w} × ${h}: the month table (13 months) stands inside its box (${sp.box?.h} px against its ${sp.box?.min} px height)`)
          if (w === 1280) {
            await ctx.shot('orrery-year-1982-1280-card', page.locator(`${VIEW} .pv-dial`))
            await copyFromRest(ctx)
          }
        }
        await freezeAt(ctx, YEAR.at)
        await key(ctx, 'n')
        await captionFrom(ctx, '2026-')
        await yearSettled(ctx)
        const group = page.getByRole('radiogroup', { name: 'Label language' })
        let was = null
        await ctx.openTab('Overview')
        for (const l of ['English', 'IAST', 'देवनागरी']) if (await group.getByRole('radio', { name: l, exact: true }).isChecked()) was = l
        await ctx.setMode('hi')
        for (const w of [1440, 1280]) {
          await ctx.setWindow(w, 900)
          await toPanchanga(ctx)
          await yearSettled(ctx)
          const r = await registry(ctx, ID)
          ctx.check(
            r.counts?.yearLabelsLeft === 0 && r.counts?.calloutsLeft === 0 && r.overlaps === 0 && r.crossings === 0,
            `${w} Devanagari: every month label and margin callout placed (${r.counts?.yearLabelsLeft} and ${r.counts?.calloutsLeft} left), no overlap (${r.overlaps}) or crossing (${r.crossings})`,
          )
          const tw = await page.evaluate(tableLines, [VIEW, w === 1440])
          ctx.check(
            !!tw && tw.rows === n && tw.tall.length === 0 && tw.broken.length === 0 && tw.over !== null && tw.over <= 0.5 && tw.apart.length === 0,
            `${w} Devanagari: each ordinary month row one line high${w === 1440 ? '' : ' (the row whose date carries its year may take two)'}, no date, time or status part broken (${tw ? [...tw.tall, ...tw.broken.map((b) => `“${b}” broken`)].join('; ') || 'none' : 'no table'}), the table within the panel's bleed (${tw?.over ?? 'no'} px past it), every cell a table cell abutting the one before (${tw?.apart.join('; ') || 'none apart'})`,
          )
          if (w === 1440) {
            await ctx.shot('orrery-year-deva-card', page.locator(`${VIEW} .pv-dial`))
            // the month table's status in the label script, as its names (review 2: `अधिक ज्येष्ठ` beside a Latin `adhika`)
            const yh = await year(ctx)
            ctx.check(
              yh.terms[YEAR.adhika] === 'अधिक@sa-Deva' && /^अधिक · \S+ h before मिथुन$/.test(yh.status[YEAR.adhika] ?? '') && yh.terms.filter(Boolean).length === 1,
              `Devanagari: the adhika row's status “${yh.status[YEAR.adhika]}”, its term ${yh.terms[YEAR.adhika]} (the only status term)`,
            )
            const dwd = await frameDrawn(ctx)
            ctx.check(!!dwd && dwd.top.length === 0 && dwd.foot.length === 0, `1440 Devanagari: ${drawnWords(dwd)}`)
            await ctx.shot('orrery-year-deva-table', page.locator(`${VIEW} .orr-yt`))
          }
        }
        // 2018 under Devanagari too (IN-orrery §13.3: the e2e holds 2026 and 2018 at both widths in both scripts)
        await freezeAt(ctx, YEAR.also)
        await key(ctx, 'n')
        await captionFrom(ctx, '2018-')
        for (const w of [1440, 1280]) {
          await ctx.setWindow(w, 900)
          await yearSettled(ctx)
          const r = await registry(ctx, ID)
          ctx.check(
            r.counts?.yearLabelsLeft === 0 && r.counts?.calloutsLeft === 0 && r.overlaps === 0 && r.crossings === 0 && r.problems.length === 0,
            `${w} 2018 Devanagari: every month label and margin callout placed (${r.counts?.yearLabelsLeft} and ${r.counts?.calloutsLeft} left), no overlap (${r.overlaps}) or crossing (${r.crossings})${r.problems.length ? ` (${r.problems.slice(0, 4).join('; ')})` : ''}`,
          )
          if (w === 1440) await ctx.shot('orrery-year-2018-deva-card', page.locator(`${VIEW} .pv-dial`))
        }
        // 1982 under Devanagari: the month table inside its box (R-R: the box holds a kṣaya year's table), the spokes
        // whole and the texts on their chips, those across another month's spoke listed (IN-orrery §13.3, §13.5)
        await freezeAt(ctx, YEAR.kshaya.at)
        await key(ctx, 'n')
        await captionFrom(ctx, '1982-')
        for (const [w, h] of [
          [1280, 800],
          [1440, 900],
        ]) {
          await ctx.setWindow(w, h)
          await yearSettled(ctx)
          const sp = await page.evaluate(yearSpokeFacts, [SVG, VIEW, YEAR.kshaya.month])
          console.log(`S15 1982 Devanagari at ${w} × ${h}, texts across a spoke other than their own: ${sp.across.map((x) => `${x.k} “${x.text}” over spoke ${x.spokes.join(', ')}${x.chipped ? '' : ' (no chip)'}`).join('; ') || 'none'}`)
          ctx.check(
            sp.spokes.length === 12 && sp.spokes.every((m) => m === 1) && sp.chips === sp.texts && sp.across.every((x) => x.chipped) && !!sp.box && sp.box.h <= sp.box.min + 0.5,
            `1982 Devanagari at ${w} × ${h}: twelve whole spokes (${sp.spokes.join(' ')} segments), a chip under each of the ${sp.texts} labels and callouts (${sp.chips}), every text across a spoke on its chip (${sp.across.map((x) => x.k).join(', ') || 'none'}); the month table inside its box (${sp.box?.h} px against its ${sp.box?.min} px height)`,
          )
          if (w === 1280) await ctx.shot('orrery-year-1982-deva-1280')
        }
        await freezeAt(ctx, YEAR.at)
        await key(ctx, 'n')
        await captionFrom(ctx, '2026-')
        await ctx.openTab('Overview')
        if (was) await group.getByRole('radio', { name: was, exact: true }).click()
        await ctx.setWindow(1440, 900)
        // R-Q: the scope is the tab's; a switch to another view and back keeps it, the other chart's tab keeps its own
        await toPanchanga(ctx)
        ctx.check((await scopeOf(ctx)) === 'Year', 'R-Q: after a switch to Overview and back, the tab is still in the Year scope')
        await chartTab(ctx, UNKNOWN).click()
        await toPanchanga(ctx)
        const other = await scopeOf(ctx)
        await chartTab(ctx, startedOn).click()
        await toPanchanga(ctx)
        ctx.check(other === 'Day' && (await scopeOf(ctx)) === 'Year', `R-Q: the other chart's tab keeps its own scope (${other}); back on this one, Year (${await scopeOf(ctx)})`)
        // Y back to Day: the day's dial and its limb list again, the table gone
        await key(ctx, 'y')
        const back = await companion(ctx)
        const dd = await dial(ctx)
        ctx.check(
          (await scopeOf(ctx)) === 'Day' && back.frame === 'Sky' && dd.hands === 2 && (await year(ctx)).rows.length === 0,
          `Y back to Day: the frame control (${back.frame}), the two hands (${dd.hands}), no month table`,
        )
        // the limb list's focus rule in its gutter too: ↓ ↓ focuses the nakṣatra ring, its row marked
        await key(ctx, 'ArrowDown')
        await key(ctx, 'ArrowDown')
        const limbGap = await page.evaluate(barGap, [VIEW, '.limb.fx', '.k'])
        ctx.check(limbGap !== null && limbGap >= 4, `a focused limb row's rule stands in the gutter, its key's first glyph ${limbGap} px after it (≥ 4; review 2)`)
        await ctx.shot('orrery-limb-fx', page.locator(`${VIEW} .pv-limbs`))
        await resetPlace(ctx)
      } finally {
        await unfreeze(ctx)
      }
      await key(ctx, 'n')
    },
  )

  const away = () => ctx.openTab('Overview')
  const back = () => toPanchanga(ctx)
  // the Year scope (IN-orrery §13.5) draws no hand, so it has no probe drag, and no MORPH (S keeps the sky frame)
  let yearMode = false
  const probeDrag = async () => {
    const r = await dragMoon(ctx, -15)
    ctx.check(!!r && r.after !== r.before, `the probe drag scrubs the instant (“${r?.before}” → “${r?.after}”)`)
    await key(ctx, 'n')
  }
  const audit = {
    away,
    back,
    // each key seen to act (the kit's sweep), from no ring or month focus, and Escape last clears the focus, so the next
    // size's sweep starts from none again (the dial keeps the DOM focus from one size to the next, and with it the ring
    // or month focus: run S15-w5-r1's Year sweeps drifted a month on at each size, ↓ ↓ ↑ leaving the next month
    // focused, until the second ↓ met the year's last month). Day: ↓ ↓ ↑ goes sign, nakṣatra, sign (review 2 of wave
    // 4: after one ↓ it stood on the sign ring, the outermost, where ↑ keeps the focus, IN-orrery §6). Year: ↓ and ↑
    // each focus the instant's month from none (§13.5), Escape between, so no key meets either end of the year
    get keys() {
      return yearMode ? ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'Escape', 'ArrowUp', 'Escape'] : ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'Escape']
    },
    get drag() {
      return yearMode ? undefined : probeDrag
    },
    get noProbe() {
      return yearMode ? 'the Year scope draws no hand to drag: its pointer only hovers, its instant moves by the keys (IN-orrery §13.5)' : undefined
    },
  }
  // a round trip (two MORPHs, both timed) that ends in the frame it began in, so each of T-PERF's runs, and the next
  // width's, measures the frame its figures are reported for (review: one press a run flipped the frame each run)
  const morphFrame = async (p) => {
    const f = (await companion(ctx)).frame
    await p.locator(`${SVG} [data-hit="dial"]`).focus()
    for (let i = 0; i < 2; i++) {
      await p.keyboard.press('s')
      await p.waitForTimeout(900)
    }
    ctx.check((await companion(ctx)).frame === f, `T-PERF: the MORPH round trip ends in the frame it began in (${f})`)
  }
  const measure = {
    // the kit's cold mount (Collapse, the cache emptied, Expand): a view switch away and back shows the view again from
    // its <Activity>, no new mount (the kit's T-PERF names such a first paint and leaves it out)
    cold: async () => {
      await coldMount(ctx, ID)
      await page.locator(`${VIEW} ${CARD}`).waitFor()
      // the entry's node count is written when its audits run: settled, so T-PERF reads the new mount's
      await settled(ctx, ID)
      return page
    },
    focus: async (p) => p.locator(`${SVG} [data-hit="dial"]`).focus(),
    scrubKey: 'ArrowRight',
    get morph() {
      return yearMode ? undefined : morphFrame
    },
  }

  await ctx.step('Pañcāṅga Orrery: T-AUDIT, Copy as text, T-IDLE, T-PERF (S15-A4)', async () => {
    await ctx.setWindow(1440, 900)
    await toPanchanga(ctx)
    await auditInstrument(ctx, ID, audit)
    // T-DIR (I2): the dial turns as the chart style says, `display.wheel.direction` overriding it, in both frames and in
    // the Year, which is drawn in the sky frame (review 3: the Year was never turned). Before Copy as text: T-DIR opens
    // the Settings route, and a tab hidden within the 1.2 s the button says `Copied` keeps saying it (ui/CopyAsText.tsx
    // clears its timer as an effect's cleanup; requested to the kit).
    for (const f of ['Sky', 'Sun', 'Year']) {
      await ctx.setWindow(1440, 900)
      await toPanchanga(ctx)
      if (f === 'Year') await toScope(ctx, 'Year')
      else await toFrame(ctx, f)
      await tDir(ctx, ID, { show: () => toPanchanga(ctx) })
    }
    await toPanchanga(ctx)
    await toScope(ctx, 'Day')
    await toFrame(ctx, 'Sky')
    await copyFromRest(ctx)
    // T-IDLE at a fixed instant (following now, the dial moves with the app's minute clock, as the view does)
    await key(ctx, 'Shift+ArrowRight')
    await key(ctx, 'Shift+ArrowLeft')
    await page.mouse.move(2, 2)
    await page.waitForFunction((k) => !document.querySelector(`[data-inst="${k}"] [data-pending]`), ID, { timeout: 30000 })
    await settled(ctx, ID)
    // Copy as text says `Copied` for 1.2 s and then goes back (its title, icon and data-state): that is the press's own
    // answer, not the drawing at rest, so the idle is measured once it is back.
    await page.waitForFunction((k) => ![...document.querySelectorAll(`[data-inst="${k}"] .inst-btn[data-state]`)].some((b) => b.getAttribute('data-state') !== 'idle'), ID, { timeout: 10000 })
    await idle(ctx, ID)
    await key(ctx, 'n')
    for (const f of ['Sky', 'Sun', 'Year']) {
      if (f === 'Year') await toScope(ctx, 'Year')
      else await toFrame(ctx, f)
      yearMode = f === 'Year'
      const pr = await perf(ctx, ID, measure)
      await toPanchanga(ctx)
      for (const [w, r] of Object.entries(pr ?? {})) {
        console.log(`S15 perf ${f} ${w}: ${JSON.stringify(r)}`)
        ctx.check(r.nodes <= 700, `${ID} ${f}: the drawing at ${w} has ${r.nodes} nodes (≤ 700, T1-01)`)
      }
    }
    yearMode = false
    await toScope(ctx, 'Day')
    await toFrame(ctx, 'Sky')
    // the cold view switch (IK.md §16) to the Pañcāṅga view (8): PA1, the day record and PA2 are its named exceptions
    // (INSTRUMENTS-PORT §6.7: 200, 350 and 500 ms); with Year as the tab's scope, PA3 and the day record (200 and 350 ms,
    // as PORT §6.7 names them since the lead's amendment of 2026-12-15: the Year's line 2 waits on the day record,
    // IN-orrery §3). Each run is cold (ruling C59): the chart's tab is opened afresh (`freshTab`, so the press mounts the
    // view, which an <Activity> would otherwise show again), its scope preset (`prepare`), and now is in a year no run
    // before it used (`coldNow`; as the Kakṣyā Field's step), so no series it asks is cached; the step holds that each
    // run asked its scope's series after the press (review 2: every run was served from the cache, so nothing was
    // pending and the switch's R-R checks held vacuously; wave 3: every run showed the view again)
    const chartName = startedOn.split(',')[0]
    let ahead = 0
    for (const scope of ['Day', 'Year']) {
      const series = scope === 'Year' ? 'Amānta year' : 'Sun–Moon series'
      // the cold switch's layout shifts named (C25's way: a shift is explained before it is judged): one cold switch
      // with every `layout-shift` entry's sources, each node with its box before and after, written to the log
      await freshTab(ctx, chartName)
      ctx.check(
        (await page.evaluate(([k, v]) => window.__verify?.prepare?.(k, v) ?? null, [ID, { segment: scope === 'Year' ? 'year' : 'day' }])) !== null,
        `the ${scope} scope preset on the chart's fresh tab`,
      )
      ahead += 1
      await freezeAt(ctx, coldNow(ahead))
      await page.evaluate(() => {
        const box = (r) => `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}×${Math.round(r.height)}`
        const what = (n) => (n instanceof Element ? `${n.tagName.toLowerCase()}${n.className && typeof n.className === 'string' ? `.${n.className.trim().split(/\s+/).join('.')}` : ''} “${(n.textContent ?? '').trim().slice(0, 40)}”` : n ? `#text “${(n.textContent ?? '').trim().slice(0, 40)}” in ${n.parentElement?.className ?? ''}` : 'gone')
        window.__s15Shifts = []
        window.__s15Po = new PerformanceObserver((l) => {
          for (const e of l.getEntries()) window.__s15Shifts.push({ at: Math.round(e.startTime), value: Number(e.value.toFixed(4)), sources: (e.sources ?? []).map((x) => `${what(x.node)} ${box(x.previousRect)} → ${box(x.currentRect)}`) })
        })
        window.__s15Po.observe({ type: 'layout-shift' })
      })
      await page.keyboard.press('8')
      await settledFull(ctx)
      await page.waitForTimeout(600)
      const shifts = await page.evaluate(() => {
        window.__s15Po.disconnect()
        return window.__s15Shifts
      })
      console.log(`S15 view switch ${scope} layout shifts: ${JSON.stringify(shifts)}`)
      const presses = []
      const asked = []
      const askedSince = (t0) => page.evaluate(([t, l]) => (window.__verify?.viewRequests ?? []).some((r) => r.at >= t && r.label === l), [t0, series])
      const sw = await viewSwitch(ctx, ID, {
        cold: async () => {
          if (presses.length) asked.push(await askedSince(presses[presses.length - 1]))
          await freshTab(ctx, chartName)
          ahead += 1
          await freezeAt(ctx, coldNow(ahead))
        },
        prepare: { segment: scope === 'Year' ? 'year' : 'day' },
        // the requests the kit sends to host B (its API now takes them; this step's own sends gave it none, run
        // S15-fix1-r1), trial charts of the chart the run started on (the unknown-time chart takes no trial: run r2)
        busyHostB: () => hostBLoad(ctx, chartName),
        press: async () => {
          presses.push(await page.evaluate(() => performance.now()))
          await page.keyboard.press('8')
        },
        // the Year's first paint waits on PA3 and the day record: its line 1 waits on the year record, its line 2 on
        // the day record and then on PA3 (IN-orrery §3), and it shows nothing of PA2's (review 1 of wave 4: line 2
        // waited on PA3 first, so the day record, pending at the paint whenever PA3 landed first, went unnamed)
        exceptions: scope === 'Year' ? { [series]: 200, 'Day record': 350 } : { [series]: 200, 'Day record': 350, 'Pañcāṅga cycles': 500 },
      })
      if (presses.length) asked.push(await askedSince(presses[presses.length - 1]))
      ctx.check(
        presses.length > 0 && asked.length === presses.length && asked.every(Boolean),
        `the view switch into ${scope} is cold: ${asked.filter(Boolean).length} of ${presses.length} runs asked the ${series} after the press`,
      )
      console.log(
        `S15 view switch ${scope}: ${JSON.stringify(Object.fromEntries(Object.entries(sw).map(([w, m]) => [w, Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { p95: v.p95, load1: v.load1 }]))])))}`,
      )
      await toPanchanga(ctx)
    }
    await unfreeze(ctx)
    await key(ctx, 'n')
    await toScope(ctx, 'Day')
  })

  await ctx.step('Pañcāṅga Orrery: a body shorter than its column scrolls, its fold between two lines (1280 × 800, 1366 × 768)', async () => {
    // The tab is first hidden and shown again (the Settings route and back): the card still follows the window. The
    // first fix read the workspace once, while the shown tab was not yet back in the document, and found none, so the
    // card kept its 900 px height at every smaller window (body 568 at 1280 × 800, the time bar over lines 4 and 5).
    await ctx.setWindow(1440, 900)
    await toPanchanga(ctx)
    await ctx.openSettings()
    await ctx.toWorkspace()
    for (const [w, h] of [
      [1280, 800],
      [1366, 768],
    ]) {
      await ctx.setWindow(w, h)
      await toPanchanga(ctx)
      const a = await page.evaluate(bodyFacts, VIEW)
      // the card is the workspace less 20 px or shorter (folded), never the 644 px a 900 px window gives
      ctx.check(
        !!a && a.room !== null && a.cardH !== null && a.cardH <= a.room - 20 && a.cardH < 644,
        `${w} × ${h}: after the Settings route and back, the card follows the window (card ${a?.cardH} px, workspace ${a?.room} px, body ${a?.clientH} px)`,
      )
      ctx.check(
        !!a && a.overflowY === 'auto' && a.scrollH > a.clientH,
        `${w} × ${h}: the drawing (${a?.scrollH} px) is taller than the body (${a?.clientH} px), and the body scrolls (overflow-y ${a?.overflowY})`,
      )
      ctx.check(!!a && a.cut.length === 0 && a.hidden.length > 0, `${w} × ${h}: at rest the fold cuts no readout text (${a?.cut.join(', ') || 'none cut'}); lines ${a?.hidden.join(', ')} under it`)
      ctx.check(
        !!a && a.axis !== null && Math.abs(a.axis) <= 0.5,
        `${w} × ${h}: the scrolling dial stands on the card's axis (${a?.axis} px off; the scroll bar's gutter ${a?.gutter} px, kept on both edges)`,
      )
      await page.locator(`${VIEW} ${CARD} .orr-body`).evaluate((el) => el.scrollTo(0, el.scrollHeight))
      await page.waitForTimeout(200)
      const b = await page.evaluate(bodyFacts, VIEW)
      ctx.check(
        !!b && b.scrollTop > 0 && b.cut.length === 0 && b.hidden.length === 0 && ['1', '2', '3', '5'].every((l) => b.lines[l]),
        `${w} × ${h}: scrolled ${b?.scrollTop} px, every readout line in view and none cut (${
          b
            ? Object.entries(b.lines)
                .map(([l, x]) => `${l}: ${x}`)
                .join(' / ')
            : 'no body'
        }${b?.cut.length ? `; cut ${b.cut.join(', ')}` : ''})`,
      )
      await ctx.shot(`orrery-${w}x${h}-scrolled-card`, page.locator(`${VIEW} .pv-dial`))
      await page.locator(`${VIEW} ${CARD} .orr-body`).evaluate((el) => el.scrollTo(0, 0))
    }
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Pañcāṅga Orrery: state coverage (the Day’s Sky and Sun and the Year under Devanagari labels, an unknown time, a polar place, reduced motion)', async () => {
    let labelsWere = null
    await stateCoverage(ctx, ID, {
      modes: {
        Sky: async () => {
          yearMode = false
          await toPanchanga(ctx)
          await toScope(ctx, 'Day')
          await toFrame(ctx, 'Sky')
        },
        Sun: async () => {
          yearMode = false
          await toPanchanga(ctx)
          await toScope(ctx, 'Day')
          await toFrame(ctx, 'Sun')
        },
        Year: async () => {
          yearMode = true
          await toPanchanga(ctx)
          await toScope(ctx, 'Year')
        },
      },
      states: {
        'second chart': async () => {
          await secondChartTab(ctx)
          return async () => {
            await chartTab(ctx, startedOn).click()
          }
        },
        'labels=hi': async () => {
          await ctx.openTab('Overview')
          const group = page.getByRole('radiogroup', {
            name: 'Label language',
          })
          for (const n of ['English', 'IAST', 'देवनागरी']) if (await group.getByRole('radio', { name: n, exact: true }).isChecked()) labelsWere = n
          await ctx.setMode('hi')
          return async () => {
            await ctx.openTab('Overview')
            if (labelsWere) await group.getByRole('radio', { name: labelsWere, exact: true }).click()
          }
        },
        'unknown time': async () => {
          await chartTab(ctx, UNKNOWN).click()
          return async () => {
            // the inspector's focus the noon scan gave (`insFocus`) let go, so each mode enters the state as the first did
            await insLetGo(ctx)
            await chartTab(ctx, startedOn).click()
          }
        },
        'polar place': async () => {
          await toPanchanga(ctx)
          // a date of Tromsø's polar night, now fixed there: the states before move the instant on (T-PERF's scrubs, 360
          // hours a measurement), and run S15-w3-fix2-r2 found the Year's view on 12 February 2027, a day with a sunrise
          await freezeAt(ctx, POLAR_NIGHT.at)
          await setPlace(ctx, POLAR_NIGHT.place)
          await key(ctx, 'n')
          // the setter's own work, the view's place; the state coverage reads it again after each mode's entry (`holds`)
          const held = await polarHolds(ctx, POLAR_NIGHT.place)
          ctx.check(held.ok, `${ID}: the polar place's setter puts the Pañcāṅga view at a polar place (${held.read})`)
          return async () => {
            await toPanchanga(ctx)
            await resetPlace(ctx)
            await unfreeze(ctx)
            await key(ctx, 'n')
          }
        },
        'reduced motion': async () => {
          await page.emulateMedia({ reducedMotion: 'reduce' })
          return async () => page.emulateMedia({ reducedMotion: 'no-preference' })
        },
      },
      // the Orrery's own polar state: the view's place and its record's polar note, never the chart's (IN-orrery §11)
      holds: { 'polar place': () => polarHolds(ctx, POLAR_NIGHT.place) },
      audit,
      perf: measure,
      companion: `${VIEW} .pv-comp`,
      // (the Year's month table stands inside the companion, `.pv-comp`, so it is scanned with it; review 2 of wave 4: as
      // a scope of its own it found nothing in the Day)
      noonScopes: [CARD, `${VIEW} .pv-comp`, 'aside.inspector'],
      focus: () => insFocus(ctx),
      // T-EQ with the companion in each mode and state (review 1 of wave 4: the coverage held none): the Day's current
      // cells are the limb list's elements, and line 3's flags the engine's (`flagsEq`); the Year's flagged months
      // (lines 3 and 4) are the month table's rows marked
      // adhika or kṣaya, each month's label on the spiral starts with its row's name (a kṣaya month's runs on to its
      // term and dropped name), and one row is current
      eq: async (mode, state) => {
        if (mode !== 'Year') {
          const d = await dial(ctx)
          const c = await companion(ctx)
          const limbs = ['tithi', 'nakshatra', 'yoga', 'karana']
          ctx.check(
            !!d && !!c && limbs.every((l) => Number.isInteger(d.cur[l]) && d.cur[l] === c.rows[l]?.index),
            `${ID}: ${mode} · ${state}: T-EQ each ring's current cell is the limb list's element (${limbs.map((l) => `${l} dial ${d?.cur[l]} list ${c?.rows[l]?.index}`).join('; ')})`,
          )
          await flagsEq(ctx, `${ID}: ${mode} · ${state}`)
          return
        }
        const y = await year(ctx)
        const marks = await page.evaluate(
          ([s, v]) => {
            const root = [...document.querySelectorAll(v)].find((r) => r.getClientRects().length > 0)
            return {
              flagged: [...new Set([...(document.querySelector(s)?.querySelectorAll('text.orr-ro[data-flag]') ?? [])].map((t) => Number(t.getAttribute('data-flag').split(':')[1])))].sort((a, b) => a - b),
              rows: [...(root?.querySelectorAll('.orr-yt tr[data-month]') ?? [])].filter((r) => r.querySelector('th.orr-yt-st')).map((r) => Number(r.dataset.month)),
            }
          },
          [SVG, VIEW],
        )
        const unlike = (y?.rows ?? []).flatMap((name, i) => (y.labels[i]?.startsWith(name) ? [] : [`${i}: row ${name}, label ${y.labels[i] ?? 'none'}`]))
        ctx.check(
          !!y && y.rows.length > 0 && JSON.stringify(marks.flagged) === JSON.stringify(marks.rows) && unlike.length === 0 && y.cur.length === 1,
          `${ID}: ${mode} · ${state}: T-EQ lines 3 and 4 flag the months the table marks (${marks.flagged.join(', ') || 'none'} vs ${marks.rows.join(', ') || 'none'}), each of the ${y?.rows.length} months' label starts with its row's name${unlike.length ? ` (${unlike.join('; ')})` : ''}, one current row (${y?.cur.join(', ')})`,
        )
      },
    })
    yearMode = false
    await toPanchanga(ctx)
    await toScope(ctx, 'Day')
    await toFrame(ctx, 'Sky')
  })

  await ctx.step('Pañcāṅga Orrery: the bus’s range at its end (SCOPE C90): a date in range takes the range’s nearest instant, unrefused; a date past it is marked and said once; a move or Play past the end is refused, said once by the kit', async () => {
    // review 1 of wave 4: Enter on 2399-11-30 at Los Angeles before sunrise was refused (the same clock lay past the
    // range's end) while the kit said that date was supported
    await ctx.setWindow(1440, 900)
    await toPanchanga(ctx)
    await toScope(ctx, 'Day')
    await freezeAt(ctx, RANGE_EDGE.at)
    try {
      await setPlace(ctx, RANGE_EDGE.place)
      await key(ctx, 'n')
      const read = async () => {
        const d = await dial(ctx)
        const f = await ctx.page.evaluate((v) => {
          const root = [...document.querySelectorAll(v)].find((x) => x.getClientRects().length > 0)
          const el = root?.querySelector('#pv-date')
          const msg = root?.querySelector('.pv-date-msg')
          const cs = el ? getComputedStyle(el) : null
          const probe = document.createElement('div')
          probe.style.color = 'var(--negative)'
          root?.appendChild(probe)
          const negative = getComputedStyle(probe).color
          probe.remove()
          return {
            head: root?.querySelector('.pv-head h2')?.textContent?.trim() ?? null,
            headTop: root?.querySelector('.pv-head')?.getBoundingClientRect().top ?? null,
            field: el?.value ?? null,
            bad: el?.classList.contains('bad') ?? null,
            invalid: el?.getAttribute('aria-invalid') ?? null,
            title: el?.getAttribute('title') ?? null,
            // the problem in words under the field, the field's description (IN-orrery §5)
            msg: msg && msg.getClientRects().length > 0 ? (msg.textContent ?? '').trim() : null,
            described: !!msg && el?.getAttribute('aria-describedby') === msg.id,
            // the mark under the focus ring: the border's width and ink, the ring's offset outside it
            ring: cs && document.activeElement === el ? { border: cs.borderTopWidth, ink: cs.borderTopColor === negative, offset: cs.outlineOffset, outline: cs.outlineWidth } : null,
            playing: root?.querySelector('[data-inst="orrery"] .orr-play')?.getAttribute('aria-pressed') ?? null,
          }
        }, VIEW)
        return { ...f, at: instantOf(d?.lines['1']), sel: d?.sel ?? null }
      }
      const range = (xs) => xs.filter((x) => x.includes(RANGE_SAID)).length
      const before = await read()
      ctx.check(before.field === RANGE_EDGE.day, `the view at ${RANGE_EDGE.place} before its sunrise stands on ${RANGE_EDGE.day} (field “${before.field}”, “${before.head}”, “${before.at}”)`)
      const dateIn = ctx.panel().locator('#pv-date')
      // a date in range whose same clock lies past the range's end: the view moves to it, at the range's last minute
      await listen(ctx)
      await dateIn.fill(RANGE_EDGE.past)
      await dateIn.press('Enter')
      await settledFull(ctx)
      await page.waitForTimeout(400)
      const inRange = await read()
      const saidIn = await heard(ctx)
      // the clock moved (05:00 to 15:59 PST) is said once (R-G; review 2 of wave 4: nothing was said)
      const held = `${RANGE_HELD}${inRange.at}`
      ctx.check(
        inRange.field === RANGE_EDGE.past && !inRange.bad && inRange.at.startsWith(RANGE_EDGE.nearest) && inRange.head !== before.head && range(saidIn) === 0 && saidIn.filter((x) => x === held).length === 1,
        `Enter on ${RANGE_EDGE.past}: the view moves to the date at the range's nearest instant, 2399-11-30 23:59 UT (“${inRange.at}”, “${inRange.head}”; field “${inRange.field}”, marked ${inRange.bad}), nothing refused, the held clock said once (said: ${JSON.stringify(saidIn)})`,
      )
      // SCOPE C173(b) (detail-QA r3, IQF4 K3): past PA2's end, line 3, the inspector's Kṣaya and vṛddhi and the spoken
      // list name the last minute PA2 is asked whole, 2399-10-22 16:48 PDT (PA2_LAST less 59.999 s; 16:49 is asked only
      // to 16:49:55.2), never 16:49. Only the unit case (orrery.test.ts, Los Angeles 23:49:56 UT) held these words.
      {
        const lim = '2399-10-22 16:48 PDT'
        const full = `Kṣaya and vṛddhi are computed up to ${lim}: the cycles need 70 days of ephemeris on each side of the instant`
        const l3 = await page.evaluate((s) => {
          const ts = [...document.querySelectorAll(`${s} text.orr-ro[data-line="3"]`)]
          const own = (t) =>
            [...t.childNodes]
              .filter((c) => c.nodeType === 3)
              .map((c) => c.textContent)
              .join('')
          return { text: ts.map(own).join(' '), titles: ts.map((t) => t.querySelector('title')?.textContent ?? ''), pending: ts.some((t) => t.hasAttribute('data-pending')) }
        }, SVG)
        const ins = await page.evaluate(() => [...document.querySelectorAll('aside.inspector [data-sec="orrery.udaya"] li')].map((li) => li.textContent ?? ''))
        const spoken = (await companion(ctx))?.spoken ?? []
        const wrong = [l3.text, ...l3.titles, ...ins, ...spoken].filter((x) => /16:49/.test(x))
        ctx.check(
          (l3.text === full || (l3.text === `Kṣaya and vṛddhi: computed up to ${lim}` && l3.titles.every((x) => x === full))) && !l3.pending,
          `${RANGE_EDGE.past} past PA2's end: line 3 names the last minute kṣaya and vṛddhi are computed up to (“${l3.text}”, titled “${l3.titles.join(' | ')}”; wanted “${full}” or its short form)`,
        )
        ctx.check(
          JSON.stringify(ins) === JSON.stringify([full]) && spoken.filter((x) => x === full).length === 1 && wrong.length === 0,
          `${RANGE_EDGE.past} past PA2's end: the inspector's Kṣaya and vṛddhi (${JSON.stringify(ins)}) and the spoken list (${JSON.stringify(spoken.filter((x) => /Kṣaya|vṛddhi/.test(x)))}) each say “${full}” once, and nothing names 16:49 (${JSON.stringify(wrong)})`,
        )
        await ctx.shot('orrery-c90-pa2-end-words', page.locator(`${VIEW} .pv-dial`))
      }
      // a date past the range: the field marked (the class, aria-invalid, the range in its title), said once, the view kept
      await listen(ctx)
      await dateIn.fill(RANGE_EDGE.beyond)
      await dateIn.press('Enter')
      await page.waitForTimeout(800)
      const past = await read()
      const saidPast = await heard(ctx)
      ctx.check(
        past.field === RANGE_EDGE.beyond && past.bad === true && past.invalid === 'true' && range(saidPast) === 1 && past.at === inRange.at && past.head === inRange.head,
        `Enter on ${RANGE_EDGE.beyond}: the draft is kept, marked (class bad ${past.bad}, aria-invalid ${past.invalid}) and said once (${JSON.stringify(saidPast)}); the view keeps its day and instant (“${past.head}”, “${past.at}”)`,
      )
      // the mark is never colour alone: the range in words under the field, its description, laid over the bar's
      // Place row so nothing moves; under the focus the 2 px border whole, the ring 1 px outside it (review 2 of wave
      // 4: the ring, 1 px inside, left 1 to 2 px of the border, and the range stood only in the title)
      ctx.check(
        past.msg === RANGE_SAID && past.described && past.title === null && past.headTop === inRange.headTop && !!past.ring && past.ring.border === '2px' && past.ring.ink && parseFloat(past.ring.offset) >= 0 && past.ring.outline === '2px',
        `the marked field's problem in words under it (“${past.msg}”; its description ${past.described}; title ${past.title === null ? 'none' : `“${past.title}”`}), the head unmoved (${past.headTop} px, ${inRange.headTop} before), and under the focus its border whole (${JSON.stringify(past.ring)})`,
      )
      // the words lie over the bar's Place row and cover it whole, 4 px past its top and its bottom, so no part of its
      // label, field or links shows beside them (wave 5's verify: 280 px from the date field's left, they ended 4.5 px
      // short of the Place field's end at 1440, a sliver of the field showing); at 1440 and at 1280, whose field is
      // narrower, in either theme (detail-QA round 1: the words were seen in light only). Each gets the marked draft
      // afresh (Enter keeps it marked and the focus in the field), after the theme, whose palette takes the focus.
      const covers = async (w, theme) => {
        await ctx.setTheme(theme)
        await dateIn.fill(RANGE_EDGE.beyond)
        await dateIn.press('Enter')
        await page.waitForTimeout(400)
        const g = await page.evaluate((v) => {
          const root = [...document.querySelectorAll(v)].find((x) => x.getClientRects().length > 0)
          const rect = (e) => {
            const r = e?.getBoundingClientRect()
            return r ? { l: r.left, r: r.right, t: r.top, b: r.bottom } : null
          }
          const msg = root?.querySelector('.pv-date-msg')
          return {
            msg: msg && msg.getClientRects().length > 0 ? rect(msg) : null,
            // the words inside their box (no line overflows it)
            fits: !!msg && msg.scrollHeight <= msg.clientHeight && msg.scrollWidth <= msg.clientWidth,
            date: rect(root?.querySelector('#pv-date')),
            row: rect(root?.querySelector('.pv-bar .pv-place')),
            parts: [...(root?.querySelectorAll('.pv-bar .pv-place :is(label, input, button, a)') ?? [])].filter((e) => e.getClientRects().length > 0).map((e) => ({ what: (e.textContent || e.getAttribute('aria-label') || e.tagName).trim(), ...rect(e) })),
          }
        }, VIEW)
        const m = g.msg
        const f = (r) => (r ? `${Math.round(r.l * 10) / 10}–${Math.round(r.r * 10) / 10} × ${Math.round(r.t * 10) / 10}–${Math.round(r.b * 10) / 10}` : 'none')
        const out = m ? g.parts.filter((p) => p.l < m.l || p.r > m.r || p.t < m.t || p.b > m.b).map((p) => `${p.what} ${f(p)}`) : []
        ctx.check(
          !!m && !!g.row && !!g.date && g.row.t >= g.date.b && m.t >= g.date.b && m.l <= g.row.l && m.r >= g.row.r && g.row.t - m.t >= 3.5 && m.b - g.row.b >= 3.5 && g.parts.length > 0 && out.length === 0 && g.fits,
          `at ${w}, ${theme.replace('parchment-', '')}: the date's words (${f(m)}) cover the bar's Place row (${f(g.row)}, under the date field, whose bottom is ${g.date?.b}) whole, 4 px past its top and bottom, each of its ${g.parts.length} parts inside them${out.length ? ` (outside: ${out.join('; ')})` : ''}, the words inside their box (${g.fits})`,
        )
        await ctx.shot(`orrery-c90-date-past-range-${w}-${theme.replace('parchment-', '')}`, [page.locator(`${VIEW} .pv-bar`), page.locator(`${VIEW} .pv-date-msg`)])
      }
      for (const w of [1440, 1280]) {
        if (w !== 1440) await ctx.setWindow(w, 900)
        for (const theme of ['parchment-light', 'parchment-dark']) await covers(w, theme)
      }
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
      await dateIn.fill(RANGE_EDGE.beyond)
      await dateIn.press('Enter')
      await page.waitForTimeout(400)
      await page.locator(`${SVG} [data-hit="dial"]`).focus()
      await page.waitForTimeout(400)
      const blur = await read()
      ctx.check(blur.field === RANGE_EDGE.past && !blur.bad && blur.invalid === null && blur.msg === null && blur.at === inRange.at, `a blur from the marked draft puts the view's date back, unmarked, its words gone (field “${blur.field}”, marked ${blur.bad}, words ${blur.msg === null ? 'none' : `“${blur.msg}”`}, “${blur.at}”)`)
      // each move past the range's last minute: refused, the range said once (by the view for its day step, by the
      // kit's status for the bus's refusals), no move words, the instant and the date kept
      const refused = async (what, act) => {
        await listen(ctx)
        await act()
        await page.waitForTimeout(800)
        const r = await read()
        const said = await heard(ctx)
        ctx.check(
          r.at === inRange.at && r.field === RANGE_EDGE.past && range(said) === 1 && said.every((x) => x.includes(RANGE_SAID)) && r.sel?.length === 0,
          `${what} at the range's last minute is refused: the instant kept (“${r.at}”), the date ${r.field}, nothing selected (${JSON.stringify(r.sel)}), the range said once and nothing else (${JSON.stringify(said)})`,
        )
      }
      await refused('`.` (the view’s day step)', async () => {
        await ctx.tab('Pañcāṅga').focus()
        await page.keyboard.press('Period')
      })
      await refused('⇧→ (a day on)', () => key(ctx, 'Shift+ArrowRight'))
      await refused('→ (an hour on)', () => key(ctx, 'ArrowRight'))
      // the Moon hand dragged on, the way the frame turns (run S15-w4-fix1-r1's −20° drag in a clockwise frame went back
      // a day and a half; run H4-fix2-r1's +20° in the anticlockwise frame vargas leaves under North did the same): the
      // drag ends at its first refused step, its end and the click after it saying nothing
      const turn = Object.values((await registry(ctx, 'orrery'))?.frameDefs ?? {}).find((d) => d.kind === 'circle')?.f.direction ?? null
      ctx.check(turn === 'clockwise' || turn === 'anticlockwise', `the Sky frame registers its turn (${turn})`)
      await refused(`a drag of the Moon hand on (the frame turns ${turn})`, () => dragMoon(ctx, turn === 'anticlockwise' ? -20 : 20))
      // Play from it: stopped at the first step past the end, said once by the kit, the instant still in range and never
      // moved back. The first frame's time always precedes the press here: each frame's time is read 5 s early (Play's
      // step is the only reader of a frame's time; the steps between frames keep their lengths), so a step from it
      // would go back 5 days (IN-orrery §8). Wave 5's verify: whether that frame fell before the press decided the case
      // (r1 passed without the clamp, r2 failed). Line 1's instant is recorded at each change while Play runs.
      await listen(ctx)
      const motion = await page.evaluate((s) => {
        const svg = document.querySelector(s)
        const own = (t) =>
          [...t.childNodes]
            .filter((c) => c.nodeType === 3)
            .map((c) => c.textContent)
            .join('')
        const line1 = () => [...svg.querySelectorAll('text.orr-ro[data-line="1"]')].map(own).join(' ').split(' · ')[0]
        window.__s15Raf = window.requestAnimationFrame
        window.requestAnimationFrame = (cb) => window.__s15Raf.call(window, (t) => cb(t - 5000))
        window.__s15Line1 = [line1()]
        window.__s15Line1Mo = new MutationObserver(() => {
          const x = line1()
          if (x !== window.__s15Line1.at(-1)) window.__s15Line1.push(x)
        })
        window.__s15Line1Mo.observe(svg, { childList: true, subtree: true, characterData: true })
        // Play runs by frames, not by the reduced-motion second (Orrery.tsx `reducedMotion`)
        return getComputedStyle(document.documentElement).getPropertyValue('--dur-morph').trim()
      }, SVG)
      await key(ctx, 'Space')
      const stopped = await page
        .waitForFunction((v) => [...document.querySelectorAll(v)].find((x) => x.getClientRects().length > 0)?.querySelector('[data-inst="orrery"] .orr-play')?.getAttribute('aria-pressed') === 'false', VIEW, { timeout: 3_000 })
        .then(() => true)
        .catch(() => false)
      await page.waitForTimeout(800)
      const seen = await page.evaluate(() => {
        window.__s15Line1Mo?.disconnect()
        if (window.__s15Raf) window.requestAnimationFrame = window.__s15Raf
        delete window.__s15Raf
        return window.__s15Line1 ?? []
      })
      const play = await read()
      const saidPlay = await heard(ctx)
      ctx.check(
        stopped && play.playing === 'false' && play.at === inRange.at && range(saidPlay) === 1 && parseFloat(motion) > 0 && seen.length > 0 && seen.every((x) => x === inRange.at),
        `Play at the range's last minute, its first frame's time before the press (morph ${motion}: by frames), stops (Play pressed ${play.playing}), the instant in range (“${play.at}”) and never moved back (line 1 read ${JSON.stringify(seen)}), the kit says the range once (${JSON.stringify(saidPlay)})`,
      )
    } finally {
      await ctx.page.evaluate(() => {
        window.__s15Mo?.disconnect()
        window.__s15Line1Mo?.disconnect()
        if (window.__s15Raf) window.requestAnimationFrame = window.__s15Raf
        delete window.__s15Raf
      })
      await toPanchanga(ctx)
      await resetPlace(ctx)
      await unfreeze(ctx)
      await key(ctx, 'n')
    }
  })

  await ctx.step('Pañcāṅga Orrery: the bus’s range at its start (SCOPE C146): a date entered on the range’s first day whose same clock and sunrise lie outside the range takes its first instant, said once, never the range message; the limbs and the dial on one instant; kṣaya and vṛddhi named not computed there and computed at the first minute named (C163)', async () => {
    // detail-QA round 1: the move into the 1800-02-01 record took the record's sunrise, 1800-01-31 21:46 UT, unclamped;
    // the bus refused it, the head stood on 1 February while the dial and line 1 stood at 2 February 07:10 (T-EQ broken
    // on every limb), and the kit said the range message for a date in range
    await ctx.setWindow(1440, 900)
    await toPanchanga(ctx)
    await toScope(ctx, 'Day')
    await freezeAt(ctx, RANGE_START.now)
    try {
      await setPlace(ctx, RANGE_START.place)
      await key(ctx, 'n')
      const dateIn = ctx.panel().locator('#pv-date')
      const limbs = ['tithi', 'nakshatra', 'yoga', 'karana']
      const read = async () => {
        const d1 = await dial(ctx)
        const c = await companion(ctx)
        const [head, place] = await page.evaluate((v) => {
          const root = [...document.querySelectorAll(v)].find((x) => x.getClientRects().length > 0)
          return [root?.querySelector('.pv-head h2')?.textContent?.trim() ?? null, root?.querySelector('.pv-place input[role="combobox"]')?.value ?? null]
        }, VIEW)
        return {
          date: c?.date ?? null,
          head,
          place,
          at: instantOf(d1?.lines['1']),
          eq: limbs.every((l) => Number.isInteger(d1?.cur[l]) && d1.cur[l] === c?.rows[l]?.index),
          cells: limbs.map((l) => `${l} dial ${d1?.cur[l]} list ${c?.rows[l]?.index}`).join('; '),
        }
      }
      const enter = async (d, at) => {
        await dateIn.fill(d)
        await dateIn.press('Enter')
        await settledFull(ctx)
        // the record lands, then the align moves the instant into it: wait for line 1 to read `at` (not forever: a view
        // that never gets there is the failure the check below reports)
        await page
          .waitForFunction(([s, x]) => [...document.querySelectorAll(`${s} text.orr-ro[data-line="1"]`)].some((t) => (t.textContent ?? '').startsWith(x)), [SVG, at], { timeout: 10_000 })
          .catch(() => undefined)
        await settledFull(ctx)
        await page.waitForTimeout(400)
        return read()
      }
      const from = await enter(RANGE_START.from, RANGE_START.fromAt)
      ctx.check(
        from.date === RANGE_START.from && from.at.startsWith(RANGE_START.fromAt) && from.eq,
        `${RANGE_START.place}, ${RANGE_START.from} entered: the instant at ${RANGE_START.fromAt} local mean time, before that day's sunrise (“${from.at}”; field ${from.date}, “${from.head}”), T-EQ (${from.cells})`,
      )
      await listen(ctx)
      const to = await enter(RANGE_START.first, RANGE_START.at)
      const said = await heard(ctx)
      const held = `${RANGE_HELD_BEFORE}${to.at}`
      ctx.check(
        to.date === RANGE_START.first && /\b1 February 1800$/.test(to.head ?? '') && to.at.startsWith(RANGE_START.at) && to.eq && !said.some((x) => x.includes(RANGE_SAID)) && said.filter((x) => x === held).length === 1,
        `${RANGE_START.first} entered from it: the view on that day (field ${to.date}, “${to.head}”) at the range's first instant (“${to.at}”), the dial's current cells the limb list's (${to.cells}), the held clock said once and the range message never (said: ${JSON.stringify(said)})`,
      )
      // SCOPE C163 (detail-QA round 2, r2-16, r2-36, r2-37): PA2 is not asked here, and every place that says so names
      // its real limit, `RANGE_START.pa2From` on line 1's clock, with the reason: line 3 (in short, the full words its
      // title, or in full), the inspector's `Kṣaya and vṛddhi` and the spoken list. The review's build said `within 70
      // days of the supported range’s end` in the inspector alone, a date 600 years off, and left line 3 empty.
      const lim = `${RANGE_START.pa2From} ${/\S+$/.exec(to.at)?.[0] ?? '(no zone on line 1)'}`
      const full = `Kṣaya and vṛddhi are computed from ${lim}: the cycles need 70 days of ephemeris on each side of the instant`
      const line3 = () =>
        page.evaluate((s) => {
          const ts = [...document.querySelectorAll(`${s} text.orr-ro[data-line="3"]`)]
          const own = (t) =>
            [...t.childNodes]
              .filter((c) => c.nodeType === 3)
              .map((c) => c.textContent)
              .join('')
          return { text: ts.map(own).join(' '), titles: ts.map((t) => t.querySelector('title')?.textContent ?? ''), pending: ts.some((t) => t.hasAttribute('data-pending')) }
        }, SVG)
      const udaya = () => page.evaluate(() => [...document.querySelectorAll('aside.inspector [data-sec="orrery.udaya"] li')].map((li) => li.textContent ?? ''))
      const l3 = await line3()
      const ins = await udaya()
      const spoken = (await companion(ctx))?.spoken ?? []
      const old = [l3.text, ...l3.titles, ...ins, ...spoken].filter((x) => /within 70 days|range’s end/.test(x))
      ctx.check(
        (l3.text === full || (l3.text === `Kṣaya and vṛddhi: computed from ${lim}` && l3.titles.every((x) => x === full))) && !l3.pending,
        `${RANGE_START.first} at the range's first instant: line 3 says where kṣaya and vṛddhi are computed from (“${l3.text}”, titled “${l3.titles.join(' | ')}”; wanted “${full}” or its short form)`,
      )
      ctx.check(
        JSON.stringify(ins) === JSON.stringify([full]) && spoken.filter((x) => x === full).length === 1 && old.length === 0,
        `${RANGE_START.first} at the range's first instant: the inspector's Kṣaya and vṛddhi (${JSON.stringify(ins)}) and the spoken list (${JSON.stringify(spoken.filter((x) => /Kṣaya|vṛddhi/.test(x)))}) each say “${full}” once, and nothing says the old words (${JSON.stringify(old)})`,
      )
      await copyFromRest(ctx)
      await ctx.shot('orrery-c146-range-start-tokyo', page.locator(`${VIEW} .pv-dial`))
      // the place back to the chart's (the home place, else the birthplace) with the date kept: the instant moves into
      // that place's record of the day (IN-orrery §5's align). Detail-QA round 1: a place change never moved it, so the
      // range's first instant stood before that place's sunrise, in the day dated 1800-01-31, outside the range, and
      // the dial said `Day record: computing` for good. The align's first choice holds there (`alignInto`): the same
      // clock a day on, the range's first instant (1800-02-01 00:00 UT) plus a day, named on line 1's own clock and
      // truncated to its minute (Chennai's local mean time, UTC+05:21:07, reads 1800-02-02 05:21; the instant left at
      // the range's first one reads 1800-02-01 05:21, before that day's sunrise)
      const dayOn = (at) => {
        const m = /UTC([+−-])(\d\d):(\d\d)(?::(\d\d))?/.exec(at ?? '')
        if (!m) return null
        const off = (m[1] === '+' ? 1 : -1) * ((Number(m[2]) * 60 + Number(m[3])) * 60 + Number(m[4] ?? 0)) * 1000
        return new Date(Date.UTC(1800, 1, 2) + off).toISOString().slice(0, 16).replace('T', ' ')
      }
      await listen(ctx)
      await ctx.panel().locator('.pv-place .linkbtn', { hasText: /^Use / }).click()
      const landed = await settledFull(ctx).then(
        () => true,
        () => false,
      )
      await page.waitForTimeout(400)
      const back = await read()
      const saidBack = await heard(ctx)
      const want = dayOn(back.at)
      ctx.check(
        landed && back.place !== null && !back.place.startsWith(RANGE_START.place) && back.date === RANGE_START.first && /\b1 February 1800$/.test(back.head ?? '') && want !== null && back.at.startsWith(`${want} `) && back.eq && !saidBack.some((x) => x.includes(RANGE_SAID)),
        `the place back to “${back.place}” with ${RANGE_START.first} kept: ${landed ? 'every readout line landed' : 'a readout line still computing after 30 s'}, the view on that day (field ${back.date}, “${back.head}”) at an instant in its record, the same clock a day on from the range's first instant (“${back.at}”, wanted ${want ?? 'a clock with its offset'}), the dial's current cells the limb list's (${back.cells}), the range message never (said: ${JSON.stringify(saidBack)})`,
      )
      await ctx.shot('orrery-c146-range-start-place-back', page.locator(`${VIEW} .pv-dial`))
      // SCOPE C163 (the fix pass's verify of r2-16): at the minute the words above name, kṣaya and vṛddhi are computed.
      // The fix pass's build asked PA2 at the instant's nearest whole minute, 01:09:00 UT, which the engine refuses, so
      // here line 3, the inspector and the spoken list said `Pañcāṅga cycles: could not be computed`
      await freezeAt(ctx, PA2_EDGE.now)
      await setPlace(ctx, RANGE_START.place)
      await key(ctx, 'n')
      const edge = await enter(PA2_EDGE.date, PA2_EDGE.at)
      const e3 = await line3()
      const eIns = await udaya()
      const eSpoken = (await companion(ctx))?.spoken ?? []
      const notComputed = [e3.text, ...e3.titles, ...eIns, ...eSpoken].filter((x) => /could not be computed|computing|computed (from|up to)/.test(x))
      ctx.check(
        edge.date === PA2_EDGE.date && edge.at.startsWith(`${PA2_EDGE.at} `) && e3.text !== '' && !e3.pending && eIns.length > 0 && notComputed.length === 0,
        `${RANGE_START.place}, ${PA2_EDGE.date} entered with the page's clock at ${PA2_EDGE.now}: the instant at the first minute the words name (“${edge.at}”, field ${edge.date}; 01:09:20 UT) has kṣaya and vṛddhi computed: line 3 “${e3.text}”${e3.pending ? ' (pending)' : ''}, the inspector ${JSON.stringify(eIns)}, nothing saying they are not (${JSON.stringify(notComputed)})`,
      )
      await ctx.shot('orrery-c163-pa2-first-minute-tokyo', page.locator(`${VIEW} .pv-dial`))
    } finally {
      // `n` first, before anything waits on the dial: a view left computing still goes back to now
      await ctx.openTab('Pañcāṅga')
      await page.locator(`${SVG} [data-hit="dial"]`).focus()
      await page.keyboard.press('n')
      await toPanchanga(ctx)
      await resetPlace(ctx)
      await unfreeze(ctx)
      await key(ctx, 'n')
    }
  })

  // Last before the closing step: the fixtures fix the page's now for their instants and put it back after.
  await ctx.step('Pañcāṅga Orrery: the near-boundary fixture (S15-A2, S15-A5) with `]` / `[` from it, the polar fixture (S15-A1), each at a frozen now', async () => {
    await ctx.setWindow(1440, 900)
    await freezeAt(ctx, NEAR.at)
    // S15-A2: the fixture's place is the home place, set in Settings, and the view's place follows it (nothing typed in
    // the view's field); the home place is put back after (the later steps expect the one the step began with)
    const homeWas = await homePlace(ctx)
    try {
      await setHome(ctx, NEAR.place)
      await toPanchanga(ctx)
      await resetPlace(ctx)
      await toFrame(ctx, 'Sky')
      {
        const h = await homePlace(ctx)
        const field = await ctx.panel().locator('.pv-place input[role="combobox"]').inputValue()
        const own = await ctx.panel().locator('.pv-place .linkbtn', { hasText: /^Use / }).count()
        ctx.check(
          h?.name === NEAR.place && Math.abs(h.lat - NEAR.lat) < 1e-4 && Math.abs(h.lon - NEAR.lon) < 1e-4 && h.tz === 'Asia/Kolkata' && field.startsWith(NEAR.place) && own === 0,
          `S15-A2: the Pañcāṅga place is the home place, set in Settings to the gazetteer's ${NEAR.place} (${JSON.stringify(h)}; the view's field “${field}”, ${own ? 'a place of its own' : 'no place of its own'}; the home place before: ${homeWas?.name ?? 'none'})`,
        )
      }
      // the reference: an instant at Howrah with no sunrise near an end
      let clear = null
      for (const date of CLEAR_DATES) {
        await setDate(ctx, date)
        if (!(await dial(ctx)).lines['4']) {
          clear = date
          break
        }
      }
      ctx.check(clear !== null, `an instant at ${NEAR.place} with no sunrise near an end, for the layout reference (${clear ?? `none of ${CLEAR_DATES.join(', ')}`})`)
      const ref = {}
      for (const w of [1440, 1280])
        for (const f of ['Sky', 'Sun']) {
          await ctx.setWindow(w, 900)
          await toFrame(ctx, f)
          const d = await dial(ctx)
          ref[`${w} ${f}`] = placesOf(d)
          ctx.check(!d.lines['4'] && d.near.length === 0, `${w} ${f} at ${clear}: line 4 is empty and silent (${JSON.stringify(d.lines['4'] ?? '')})`)
        }
      await key(ctx, 'n')
      for (const w of [1440, 1280])
        for (const f of ['Sky', 'Sun']) {
          await ctx.setWindow(w, 900)
          await toFrame(ctx, f)
          const d = await dial(ctx)
          const l4 = d.lines['4'] ?? ''
          const miss = linesDiffer(NEAR.lines, d.lines)
          console.log(`S15 near ${w} ${f}: ${JSON.stringify({ lines: d.lines, near: d.near, flags: d.flags })}`)
          ctx.check(miss.length === 0, `${w} ${f}: each line is the engine's at ${NEAR.place} ${NEAR.at} in one of its forms (${miss.join('; ') || Object.values(d.lines).join(' / ')})`)
          ctx.check(JSON.stringify(d.flags) === JSON.stringify(NEAR.flags), `${w} ${f}: line 3 names the engine's flags still to come (${d.flags.join(' ')} vs ${NEAR.flags.join(' ')})`)
          ctx.check(l4.includes(`${NEAR.soonest} (${NEAR.limb})`), `${w} ${f}: line 4 names the soonest near sunrise's full date and limb as visible text (“${l4}”; S15-A2, S15-A5)`)
          ctx.check(!/\d+\s+sunrises?\s+near an end/.test(Object.values(d.lines).join(' ')), `${w} ${f}: no line counts the near sunrises (“N sunrise(s) near an end”)`)
          ctx.check(!/(^|[^\d-])\d{2}-\d{2}(?![\d-])/.test(l4), `${w} ${f}: no month-day alone on line 4 (“${l4}”)`)
          const now = placesOf(d)
          ctx.check(
            JSON.stringify(now) === JSON.stringify(ref[`${w} ${f}`]),
            `${w} ${f}: the readout's height and the places of its lines and of the legend equal those with no sunrise near an end (${JSON.stringify(now.ys)} vs ${JSON.stringify(ref[`${w} ${f}`]?.ys)}, ${now.legend.length} legend texts)`,
          )
          if (w === 1440) await ctx.shot(`orrery-near-${f.toLowerCase()}-card`, page.locator(`${VIEW} .pv-dial`))
        }
      await ctx.setWindow(1440, 900)
      await toFrame(ctx, 'Sky')
      // ] to the next new moon, [ from there to the one before: each lands on the conjunction, its tithi Śukla
      // Pratipadā, line 3 the flags of the cycle it opens
      for (const [k, want] of [
        [']', NEAR.next],
        ['[', NEAR.prev],
      ]) {
        await key(ctx, k)
        // the key lands once PA2 and the day record agree (`landing`: up to four askings of each), so line 1 is
        // waited for before anything is read (run S15-day-rev3-r1 read the dial before `[` had moved it)
        await page
          .waitForFunction(
            ([s, at]) => {
              const own = (t) =>
                [...t.childNodes]
                  .filter((c) => c.nodeType === 3)
                  .map((c) => c.textContent)
                  .join('')
              return [...document.querySelectorAll(`${s} text.orr-ro[data-line="1"]`)].map(own).join(' ').startsWith(at)
            },
            [SVG, want.at],
            { timeout: 20_000 },
          )
          .catch(() => {})
        await settledFull(ctx)
        const d = await dial(ctx)
        ctx.check(
          (d.lines['1'] ?? '').startsWith(`${want.at} · instant`) && d.cur.tithi === 0 && d.cur.karana === 0 && JSON.stringify(d.flags) === JSON.stringify(want.flags),
          `${k} lands on the new moon at ${want.at} (“${d.lines['1']}”), tithi ${d.cur.tithi} and karaṇa ${d.cur.karana} (want 0 and 0), flags ${d.flags.join(' ')} (want ${want.flags.join(' ')})`,
        )
        // the day record, line 2 and the dial's name read the new lunation there (review 3: 7 of 14 Delhi landings
        // read Amāvāsyā, the record's tithi 1 beginning after PA2's new moon)
        const c = await companion(ctx)
        ctx.check(
          (d.lines['2'] ?? '').startsWith('Elongation 0°00′ ') && /: Śukla Pratipadā, /.test(d.label ?? '') && c.rows.tithi?.index === 0 && c.rows.karana?.index === 0,
          `${k}: line 2 (“${d.lines['2']}”), the dial's name (“${(d.label ?? '').slice(0, 60)}…”) and the limb list (tithi ${c.rows.tithi?.index}, karaṇa ${c.rows.karana?.index}) read Śukla Pratipadā and karaṇa 1`,
        )
      }
      // the near fixture's words and titles hold no developer string (§4.12)
      await devStrings(ctx, ID)
      // S15-A1: Tromsø on 2026-11-12 at 13:00 CET, where the tithi and yoga cycles have no udaya classification
      await freezeAt(ctx, POLAR.at)
      await setPlace(ctx, POLAR.place)
      await key(ctx, 'n')
      for (const w of [1440, 1280])
        for (const f of ['Sky', 'Sun']) {
          await ctx.setWindow(w, 900)
          await toFrame(ctx, f)
          const d = await dial(ctx)
          const miss = linesDiffer(POLAR.lines, d.lines)
          console.log(`S15 polar ${w} ${f}: ${JSON.stringify({ lines: d.lines, flags: d.flags })}`)
          ctx.check(
            miss.length === 0 && d.flags.length === 0,
            `S15-A1 ${w} ${f}: each line is the engine's at ${POLAR.place} ${POLAR.at} in one of its forms, line 3 keeps part (i), “not classified”, and names no flag (${miss.join('; ') || Object.values(d.lines).join(' / ')})`,
          )
        }
      await ctx.setWindow(1440, 900)
      await toFrame(ctx, 'Sky')
      const c = await companion(ctx)
      const long = c.spoken.filter((l) => /not classified/.test(l))
      ctx.check(!c.withheld, 'S15-A1: the card is not withheld at the polar place')
      ctx.check(
        long.length > 0 && long.every((l) => /not classified \(a day of the cycle has no sunrise\)/.test(l)) && !c.spoken.some((l) => /no udaya|\(no sunrise\)/.test(l)),
        `S15-A1: the spoken list states part (i) in its long form only (${long.join(' | ') || 'none'})`,
      )
      // S15-A1's inspector clause: the section states part (i) in its long form only, the spoken list's own lines
      const ins = await page.evaluate(() => [...document.querySelectorAll('aside.inspector [data-sec="orrery.udaya"] li')].map((li) => li.textContent ?? ''))
      ctx.check(
        ins.includes('tithi, yoga: not classified (a day of the cycle has no sunrise)') && !ins.some((l) => /no udaya|\(no sunrise\)/.test(l)) && ins.every((l) => c.spoken.includes(l)),
        `S15-A1: the inspector's Kṣaya and vṛddhi section states part (i) in its long form only, each line the spoken list's (${ins.join(' | ') || 'no section'})`,
      )
      await copyFromRest(ctx)
      await devStrings(ctx, ID)
      await ctx.shot('orrery-polar-card', page.locator(`${VIEW} .pv-dial`))
      // T-STATE (T1-01 States): a polar place at an instant where a cycle lacks the classification and a sunrise near an
      // end is flagged: part (i) and part (ii) on line 3, line 4 the soonest near sunrise's date and limb, nothing cut
      await freezeAt(ctx, POLAR_NEAR.at)
      await setPlace(ctx, POLAR_NEAR.place)
      await key(ctx, 'n')
      for (const w of [1440, 1280])
        for (const f of ['Sky', 'Sun']) {
          await ctx.setWindow(w, 900)
          await toFrame(ctx, f)
          const d = await dial(ctx)
          const miss = linesDiffer(POLAR_NEAR.lines, d.lines)
          const e = await registry(ctx, ID)
          const b = await page.evaluate(bodyFacts, VIEW)
          console.log(`S15 polar near ${w} ${f}: ${JSON.stringify({ lines: d.lines, flags: d.flags, clipped: e.clipped, overlaps: e.overlaps, cut: b?.cut, hidden: b?.hidden })}`)
          ctx.check(
            miss.length === 0 && /^yoga: not classified \(/.test(d.lines['3'] ?? ''),
            `T-STATE ${w} ${f}: each line is the engine's at ${POLAR_NEAR.place} ${POLAR_NEAR.at} in one of its forms, line 3 with part (i) first (${miss.join('; ') || Object.values(d.lines).join(' / ')})`,
          )
          ctx.check(
            JSON.stringify(d.flags) === JSON.stringify(POLAR_NEAR.flags),
            `T-STATE ${w} ${f}: line 3 names the classified cycles' flags still to come (${d.flags.join(' ')} vs ${POLAR_NEAR.flags.join(' ')})`,
          )
          ctx.check(
            (d.lines['4'] ?? '').includes(`${POLAR_NEAR.soonest} (${POLAR_NEAR.limb})`),
            `T-STATE ${w} ${f}: line 4 names the soonest near sunrise's full date and limb (“${d.lines['4'] ?? ''}”)`,
          )
          ctx.check(
            e.clipped === 0 && e.overlaps === 0 && !!b && b.cut.length === 0 && b.hidden.length === 0,
            `T-STATE ${w} ${f}: nothing clipped (${e.clipped} clipped, ${e.overlaps} overlaps; readout lines cut ${b?.cut.length ?? '?'}, out of view ${b?.hidden.join(', ') || 'none'})`,
          )
          if (w === 1440) await ctx.shot(`orrery-polar-near-${f.toLowerCase()}-card`, page.locator(`${VIEW} .pv-dial`))
        }
      await ctx.setWindow(1440, 900)
      await toFrame(ctx, 'Sky')
      const cn = await companion(ctx)
      ctx.check(
        cn.spoken.some((l) => /^Kṣaya and vṛddhi named up to each cycle’s end: tithi cycle to 2028-02-25 .*, nakṣatra cycle to 2028-02-29 /.test(l)),
        `T-STATE: the spoken list names each classified cycle's end (${cn.spoken.find((l) => /cycle’s end/.test(l)) ?? 'none'})`,
      )
      await resetPlace(ctx)
    } finally {
      await unfreeze(ctx)
      await setHome(ctx, homeWas?.name ?? null)
      await toPanchanga(ctx)
      await resetPlace(ctx)
    }
    await key(ctx, 'n')
  })

  await ctx.step('Pañcāṅga Orrery: T-EQ over 2025–2027 at Delhi and London, 36 instants each: line 3 names exactly the engine’s flags still to come (INSTRUMENTS-PORT §6.7)', async () => {
    // the drawn readout (its data-flag tokens, every form's) against PA2 asked of the engine at each instant, at the
    // place the view computes with (its picked place, read from the tab's store) and the app's settings: the fit under
    // the app's faces and the request path (the minute's answer, cycleHolds) included, which the unit sweep cannot see
    await ctx.setWindow(1440, 900)
    await toPanchanga(ctx)
    const instants = Array.from({ length: 36 }, (_, i) => {
      const pad = (x) => String(x).padStart(2, '0')
      return `${2025 + Math.floor(i / 12)}-${pad((i % 12) + 1)}-${pad(((i * 7) % 27) + 1)}T${pad((i * 5) % 24)}:17:00Z`
    })
    try {
      for (const place of ['Delhi', 'London']) {
        const bad = []
        let named = 0
        for (const [i, iso] of instants.entries()) {
          await freezeAt(ctx, iso)
          if (i === 0) await setPlace(ctx, place)
          await key(ctx, 'n')
          const d = await dial(ctx)
          const want = await page.evaluate(
            async ([iso, name]) => {
              const stored = Object.keys(sessionStorage)
                .filter((k) => k.startsWith('jyotish.ui.panchanga.v1.'))
                .map((k) => JSON.parse(sessionStorage.getItem(k) ?? 'null')?.place)
                .find((p) => p?.name?.includes(name))
              if (!stored) return null
              const api = window.jyotish
              const settings = (await api.getSettings()).value.calc
              const t = Date.parse(iso) / 86_400_000 + 2440587.5
              const r = await api.panchangaCycle({ place: stored, settings, jdUt: t })
              if (!r.ok) return null
              const out = []
              for (const kind of ['kshaya', 'vriddhi'])
                for (const limb of ['tithi', 'nakshatra', 'yoga']) if (r.value[limb].classified) for (const e of r.value[limb].elements) if (e[kind] && e.end > t) out.push(`${kind}:${limb}:${e.index}`)
              return out.sort()
            },
            [iso, place],
          )
          named += d.flags.length
          if (!want || JSON.stringify(d.flags) !== JSON.stringify(want)) bad.push(`${iso}: drawn ${d.flags.join(' ') || 'none'}, engine ${want?.join(' ') ?? 'not computed'}`)
        }
        ctx.check(bad.length === 0, `T-EQ ${place}: at ${instants.length} instants over 2025–2027 line 3 names exactly the engine's flags still to come (${named} named; ${bad.slice(0, 4).join('; ') || 'none differ'})`)
      }
      await resetPlace(ctx)
    } finally {
      await unfreeze(ctx)
    }
    await key(ctx, 'n')
  })

  await ctx.step('Pañcāṅga Orrery: the bare render (`?bare=1`, the T-COMP read; S15-A3) sets neither the readout nor the legend', async () => {
    await ctx.setWindow(1440, 900)
    await toPanchanga(ctx)
    await toScope(ctx, 'Day')
    await toFrame(ctx, 'Sky')
    // the query set on the running page (the History API: no reload, so the open tabs are kept); the card reads it at
    // each render, so a move of the instant draws the bare render, and a move with the query gone the card again
    const query = (q) => page.evaluate((x) => history.replaceState(history.state, '', `${location.pathname}${x}${location.hash}`), q)
    const was = await page.evaluate(() => location.search)
    const before = await dial(ctx)
    try {
      await query('?bare=1')
      await key(ctx, 'ArrowRight')
      await settled(ctx, ID)
      const d = await dial(ctx)
      const e = await registry(ctx, ID)
      ctx.check(
        Object.keys(d.lines).length === 0 && d.legend.length === 0 && Object.keys(d.cur).length === Object.keys(before.cur).length && d.hands === before.hands && e.clipped === 0 && e.overlaps === 0,
        `S15-A3: under ?bare=1 the card draws the dial (current cells ${Object.keys(d.cur).join(', ')}; ${d.hands} hands) with neither the readout nor the legend (${Object.keys(d.lines).length} readout lines, ${d.legend.length} legend texts; ${e.clipped} clipped, ${e.overlaps} overlaps)`,
      )
      await ctx.shot('orrery-bare-card', page.locator(`${VIEW} .pv-dial`))
    } finally {
      await query(was)
      await key(ctx, 'n')
      await settledFull(ctx)
    }
    const after = await dial(ctx)
    ctx.check(
      Object.keys(before.lines).length > 0 && Object.keys(after.lines).length === Object.keys(before.lines).length && after.legend.length === before.legend.length,
      `the query gone, the readout and the legend are drawn again (${Object.keys(after.lines).length} lines and ${after.legend.length} legend texts; ${Object.keys(before.lines).length} and ${before.legend.length} before)`,
    )
  })

  await ctx.step('Pañcāṅga Orrery: the charts it made are closed and the chart it began on shows again', async () => {
    for (const name of [UNKNOWN, SECOND])
      if (await chartTab(ctx, name).count()) {
        await chartTab(ctx, name).click()
        await ctx.palette('close chart tab', 'Close chart tab')
        await chartTab(ctx, name).waitFor({ state: 'detached' })
      }
    await chartTab(ctx, startedOn).click()
    // a chart tab activates in a transition (AppShell's activate): the selected tab is read once it has changed, never
    // at the click (detail-QA round 1: read at once, it was the tab the last close left showing)
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const shown = await tabs
      .getByRole('tab', { name: startedOn, exact: true, selected: true })
      .waitFor({ timeout: 5_000 })
      .then(() => true)
      .catch(() => false)
    const selected = await tabs.getByRole('tab', { selected: true }).getAttribute('aria-label')
    ctx.check(shown && selected === startedOn, `back on ${startedOn} (the selected tab: ${selected})`)
  })
}
