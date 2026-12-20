/**
 * The birth pañcāṅga (display §8.3; plan-redesign §3.1 facts; DESIGN §5 Inspector kv): a definition list in Drik
 * order. The inspector shows it while nothing is focused.
 *
 * - Keys are the UI's IAST vocabulary (Vāra, Tithi, Saṃvat, Ṛtu) in every label mode. The label mode changes the script
 *   of the calendar's Sanskrit names and terms only (U3.md §4, the app's one Devanagari rule): English spells them
 *   plainly (`Uttarayana`, `amanta`), IAST with its marks (`Uttarāyaṇa`, `amānta`), Devanagari in Devanagari
 *   (`उत्तरायण`, `अमान्त`). Every English word stays English in every mode (`lord`, `until`, `civil`, `north`, `true`,
 *   `from`, `by lunar month`, `Hindu geometric`), as the rest of the app writes them (the Graha inspector, the period
 *   inspector, the time bar), and so does a proper name the app writes in Latin everywhere (the ayanāṃśa's `Lahiri`, as
 *   the header chip and the status bar). The eras are Sanskrit names in a value (planetFacts `eraName`), so they take
 *   the label mode's script like the reckoning beside them: `Śaka 1901 · Vikrama 2036 Caitrādi`, in Devanagari
 *   `शक 1901 · विक्रम 2036 चैत्रादि` (the cohesion QA found `Śaka` and `Vikrama` in IAST beside `चैत्रादि`: two scripts in
 *   one value; the Pañcāṅga view's era keys stay IAST, as every kv key). Saṃvatsara names come from the spec's table by
 *   the engine's index.
 * - Times are HH:MM on the birth day's own clock (DESIGN §2.2: seconds only where seconds matter), as the Pañcāṅga view
 *   and Home's Today write them (`dayClock`, model/panchangaDay): a time on a later civil date than the day's sunrise
 *   reads `05:52 +1d` (`Past 24:00` reads `29:52`); the full date, the time to the second and the zone go in `title`.
 *   An end time reads `until 05:52 +1d`. The sunrise names its definition in short, one unbroken unit (`Hindu
 *   geometric`, as the header names it), the full label in `title` (`Hindu (disc centre, no refraction)`). A polar day
 *   says what the engine's `SUNRISE_POLAR` note says, in its words (planetFacts `polarEventText`, W4: no fixed copy):
 *   "no sunrise at this place" in the Vāra and Sunrise rows, "no sunset at this place" where the day has its sunrise
 *   and no sunset, in words (W15: a value never opens with `—` and goes on in words); the note's sentence in `title`. A day without its sunrise has no Sunset row (the engine
 *   names no sunset of a day that never began), as the Pañcāṅga view gives such a date one Sunrise row.
 * - One aside grammar (`Facts`, U3.md §3): a qualifier that completes the value's phrase follows it (`until 07:04`,
 *   `from Makara saṃkrānti`); every further fact is set off by `·` (`· lord Sa`, `· civil Saturday`), each fact one
 *   unbroken unit, the separators inside the muted span. An IAST term inside an English phrase is its own `sa-Latn`
 *   run (`from` + `Makara saṃkrānti`).
 * - The ayanāṃśa shows its human name and value (true or mean, as the chart header shows it), never the stored id; its
 *   value under the display's angle rule (`angleFmt`), as every other angle in the inspector.
 * - Ayana and Ṛtu name the system they are reckoned by (the engine's echo of `panchanga.ayana.system` /
 *   `panchanga.ritu.system`, types/panchanga), in the Pañcāṅga view's words: `Śiśira by lunar month`, `Uttarāyaṇa from
 *   Makara saṃkrānti`; under a solar reckoning the same date can fall in another ṛtu or ayana. The eras and the
 *   saṃvatsaras read in the Pañcāṅga view's order (Śaka, then Vikrama with its Caitrādi reckoning; the southern
 *   saṃvatsara, then the northern), each saṃvatsara with the rule it is counted by in `title` (the north one per
 *   `panchanga.samvatsara.north`), in the Pañcāṅga view's words.
 * - D5′: when the calendar ayanāṃśa differs from the chart's, each ayanāṃśa-dependent limb (nakṣatra, yoga, Moon and
 *   Sun signs) names the ayanāṃśa of its basis, and a Calendar row names the calendar's; otherwise no basis labels.
 * - Iṣṭakāla only as the engine gives it (D24): a chart entered as an iṣṭakāla shows its ghaṭīs and vighaṭīs as entered,
 *   with the ghaṭī length it was resolved with. A clock-time chart has no birth iṣṭakāla in the engine result yet, so the
 *   row is absent (never derived here from the sunrise).
 * - Every figure follows `display.format.numerals`.
 */
import { formatClock, formatDate, toNumerals, wallPartsAt } from '@shared/format'
import { karanaName, SUNRISE_DEFINITION_LABELS } from '@shared/constants'
import type { AyanamsaMode, BirthPanchanga, ChartResult, DisplaySettings, IshtakalaGhatiUnit, PanchangaSettings, SunriseDefinition } from '@shared/types'
import { ayanamsaVariesTitle } from '../model/ayanamsaVaries'
import { ayanamsaName } from '../model/format'
import { karanaLabel, langOf, masaLabel, nakshatraName, saName, sanskritMode, pointAbbr, pointEnglish, signName, tithiLabel, varaLabel, weekdayEnglish, yogaLabel, type LabelMode } from '../model/names'
import { AYANA_SYSTEM_WORDS, ayanaName, dayClock, ERA_WORDS, MASA_SYSTEM_WORDS, RITU_SYSTEM_WORDS, rituName, SUNRISE_SHORT } from '../model/panchangaDay'
import { birthUtcMs, jdToMs, msToJd, spanZone, zoneAbbr, type ZoneSpec } from '../model/time'
import { useApp } from '../state'
import { angleFmt, angleSpoken, angleText, eraName, factVaries, nakshatraMode, polarEventText, samvatsaraName, VARIES_SR, VARIES_TITLE } from './planetFacts'
import { Nm, Spoken, SrText, Txt } from './ui'

type Fact = React.ReactNode
/** A no-break space: the word space that opens an aside (`Aside`, `Facts`). */
const NBSP = '\u00a0'
const isFact = (x: Fact): boolean => x !== null && x !== undefined && x !== false && x !== ''

/**
 * Units joined by ` · ` (U3.md §3, the one list grammar of the inspector and this block): each unit is unbroken
 * (`white-space: nowrap`) and carries the separator after it, glued with a no-break space, so a line may end after `·`
 * but never starts with one and never splits a unit (`Tārā Janma`, `Ve ½`, `Ṣaṣṭyaṃśa 39`, `Hindu geometric`). `sep`
 * `,` joins with a comma instead (`Ma 5°28′, Ju 9°17′`). `lines`: each item on a line of its own (overview.css `.ln`),
 * wrapping between its own unbroken (`.nw`) parts where it is wider than the column, its continuation lines hanging
 * 1em in; the separator is then copy-only (`.copy-sep`), since the line break parts the items on screen.
 */
export function Units({ items, sep = '·', lines = false }: { items: readonly Fact[]; sep?: '·' | ','; lines?: boolean }): React.JSX.Element {
  const list = items.filter(isFact)
  return (
    <>
      {list.map((it, i) => (
        <span key={i}>
          {i > 0 && ' '}
          {/* `lines`: each item opens a line of its own and may wrap between its own unbroken parts (a yoga and its
              instances, a Kuja reading: longer than a narrow column); its separator keeps to its last word by the
              same no-break space */}
          <span className={lines ? 'ln' : 'nw'}>
            {it}
            {/* `lines`: the line break parts the items on screen, so the separator is copy-only (overview.css
                `.copy-sep`: a copy reads `A · B`, no line ends in `·`, a screen reader hears no stray dot) */}
            {i < list.length - 1 && (lines ? <span className="copy-sep" aria-hidden="true">{sep === ',' ? ',' : ' ·'}</span> : sep === ',' ? ',' : ' ·')}
          </span>
        </span>
      ))}
    </>
  )
}

/**
 * A muted aside after a value (text-3; `vargottama`, `mean 28.0`, a Facts list): it opens with its own no-break word
 * space, so a selection, a copy and the accessible text read `Śatru enemy`, `+14°56′51″ per day`, never `Śatruenemy`
 * (base.css: a copy holds what is seen), and the value keeps its first aside word on its line, as it did before the
 * space. The 5 px gap the asides have always drawn is that space (Inter's 550/2048 em: 3.22 px at 12 px) and the
 * aside's margin (overview.css `.kv dd .t3`: 1.78 px). `nw`: the whole aside is one unbroken unit. `wrap`: the space is
 * an ordinary one, so the aside may open the next line where the value and its first unit do not fit one (a long
 * nakṣatra and its `until 01:19 +1d` ran 14 px past the column, U3-f2). A string is chrome text, its IAST words tagged
 * (`Txt`).
 */
export function Aside({ children, nw = false, wrap = false }: { children: React.ReactNode; nw?: boolean; wrap?: boolean }): React.JSX.Element {
  return (
    <span className={nw ? 't3 nw' : 't3'}>
      {wrap ? ' ' : NBSP}
      {typeof children === 'string' ? <Txt>{children}</Txt> : children}
    </span>
  )
}

/**
 * A value's muted aside (text-3, separators included; `Aside`): a gloss or a qualifier that completes the value's own
 * phrase follows it after one no-break word space (`12 Kumbha`, `+14°56′51″ per day`, `Trayodaśī until 12:34`); every
 * further fact is set off by `·` (`· lord Sa`). `lead`: the aside opens with a fact (after a gloss or a bare value:
 * `Dhaniṣṭhā 4 धनिष्ठा · lord Ma`, `Śanivāra · lord Sa`), so it starts with `·`: one word space from the value, as
 * between the list's own items, also a no-break one (`.lead` takes no aside margin), so the `·` stays on the value's
 * line and no line starts with it. `wrap` (not with `lead`): the aside may start the next line (`Aside` `wrap`), for a
 * value whose first fact is a long unit (the limbs' `until 01:19 +1d`).
 */
export function Facts({ items, lead = false, wrap = false }: { items: readonly Fact[]; lead?: boolean; wrap?: boolean }): React.JSX.Element | null {
  if (!items.some(isFact)) return null
  if (!lead)
    return (
      <Aside wrap={wrap}>
        <Units items={items} />
      </Aside>
    )
  return (
    <span className="t3 lead">
      {`${NBSP}· `}
      <Units items={items} />
    </span>
  )
}

/**
 * A time on the birth day's own clock (DESIGN §5 Today; the Pañcāṅga view's and Home's rule, `dayClock`): `05:52`, and
 * `05:52 +1d` on a later civil date than the day's sunrise (`day`), or `29:52` under `Past 24:00` on the 24-hour
 * clock. `title` holds the full instant: the date in the display's date format, the time to the second, the zone.
 * The time and the title read one wall clock (`wallPartsAt`, the nearest millisecond, as `dayClock`).
 */
export interface DayTime {
  time: string
  plus: string | null
  title: string
}
export function birthDayTime(jd: number, zone: ZoneSpec, day: string, d: Pick<DisplaySettings, 'format'>, zoneName: string): DayTime {
  const numerals = d.format.numerals
  const c = dayClock(jd, zone, day, { clock: d.format.clock, numerals, pastMidnight: d.format.pastMidnight })
  const w = wallPartsAt(jd, zone)
  return { ...c, title: `${formatDate(w, d.format.date, numerals)} ${formatClock(w, { clock: d.format.clock, showSeconds: true, numerals })} ${zoneName}` }
}

/** The civil "YYYY-MM-DD" of an instant on the same wall clock as `birthDayTime` (the day its `+1d` counts from). */
export function birthDay(jd: number, zone: ZoneSpec): string {
  const w = wallPartsAt(jd, zone)
  return `${String(w.year).padStart(4, '0')}-${String(w.month).padStart(2, '0')}-${String(w.day).padStart(2, '0')}`
}

/**
 * The chart's own instant, a clock reading by definition (the birth, or an unknown time's working moment: the chart's
 * time record is the working moment's, unknown-time UT-4.2), as a JD the clock formatters read as UTC (display §9.6.0):
 * from the engine's UTC echo `utcIso`, never from `jdUt`. `jdUt` is UT1 (astro-core §4.1), up to about 0.9 s off the
 * UTC instant the reading names, so a reading at a whole minute falls in the minute before on a day UT1 ran behind
 * UTC: Chennai 1987-08-23, time unknown, jdUt 2447030.770828056 is 11:59:59.544 IST read as UTC, and the inspector
 * wrote `computed for local noon 11:59` under the header's and the banner's 12:00:00. `jdUt` only where the record
 * carries no UTC echo.
 */
export function chartInstantJd(time: Pick<ChartResult['time'], 'jdUt' | 'utcIso'>): number {
  const ms = birthUtcMs(time)
  return ms === null ? time.jdUt : msToJd(ms)
}

/**
 * An unknown birth time's working moment (unknown-time UT-4), on the clock the header and the TIME_UNKNOWN banner read:
 * the chart's own instant (`chartInstantJd`), which UT-4.2 makes the working moment's; the engine's `workingJdUt` (UT1)
 * only if the record were ever another instant's.
 */
export function workingMomentJd(chart: Pick<ChartResult, 'time' | 'unknownTime'>): number | null {
  const ut = chart.unknownTime
  if (!ut) return null
  return eventJd(ut.workingJdUt, chart.time)
}

/**
 * The JD a time of the birth day is read at (display §9.6.0 reads a JD as UTC): the chart's own instant (`time.jdUt`, to
 * the millisecond the clocks read) from its UTC echo (`chartInstantJd`), any other instant as the engine gives it. One
 * instant then has one reading wherever the inspector writes it: under the sunrise anchor the working moment IS the
 * day's sunrise (`panchanga.sun.sunrise === unknownTime.workingJdUt`), and the Birth block's `computed for sunrise`
 * (the echo) and the pañcāṅga's Sunrise row (the UT1 instant read as UTC) wrote two minutes for it where UT1 − UTC
 * crossed a minute: Chennai 2002-11-17, `06:12` above `Sunrise 06:11` (cohesion U3-q1 item 2). Every other event keeps
 * §9.6.0's reading, as the Pañcāṅga view and Home's Today write the same events (display §9.6.5 item 6: no view-level
 * ΔUT1 correction).
 */
export function eventJd(jd: number, time: Pick<ChartResult['time'], 'jdUt' | 'utcIso'>): number {
  return jdToMs(jd) === jdToMs(time.jdUt) ? chartInstantJd(time) : jd
}

/** The civil day the inspector's birth-day times count from (`+1d`): its sunrise's, else the chart's own instant's. */
export function birthDayOf(chart: Pick<ChartResult, 'time' | 'panchanga'>, zone: ZoneSpec): string {
  const sr = chart.panchanga.sun.sunrise
  return birthDay(sr === null ? chartInstantJd(chart.time) : eventJd(sr, chart.time), zone)
}

interface Tri {
  en: string
  iast: string
  hi: string
}
const tri = (t: Tri, mode: LabelMode): string => t[mode]

/**
 * The English words of the asides (U3.md §4: the label mode changes the script of the Sanskrit names and terms, never
 * an English word), the same in every mode, as the Graha inspector, the period inspector and the time bar write them.
 */
export const BIRTH_WORDS = {
  lord: 'lord',
  until: 'until',
  civil: 'civil',
  north: 'north',
  south: 'south',
  true: 'true',
  mean: 'mean',
  asEntered: 'as entered',
  topocentric: 'topocentric',
} as const

/**
 * A kv value (this block's and the inspector's); on an unknown-time chart, one the birth time decides (`v`: the engine's
 * indeterminate keys, unknown-time UT-7) is greyed with a dotted underline, titled and said so (the Vargas view's
 * grammar): never stated as a certain fact.
 */
export function Dd({ v, children, ...data }: { v: boolean; children: React.ReactNode } & { [k: `data-${string}`]: string | number }): React.JSX.Element {
  return (
    <dd {...data} className={v ? 'vy' : undefined} title={v ? VARIES_TITLE : undefined}>
      {children}
      {v && <span className="visually-hidden sr-text">{VARIES_SR}</span>}
    </dd>
  )
}

/**
 * A part of a kv value the unknown birth time decides (UT-7), greyed with the dotted underline and said so on its own
 * (`.kv dd span.vy`), so a certain part beside it keeps its ink: the inspector's D9 row's sign, dignity, vargottama and
 * puṣkara navāṃśa, its From Sun row's distance, verdict and orb, each by their own key; this block's Sunrise time,
 * whose convention beside it never varies (W14). Nothing is added where the part is certain. `title`: the part's own
 * title (an avasthā's scheme), kept on a certain part and put before the "varies" words on a varying one (the Grahas
 * table's State tags' form, `Bālādi avasthā: dead. The birth time is unknown: …`), so the innermost title a pointer
 * reads never hides that the part varies. `vyTitle`: the unknown-time sentence itself, VARIES_TITLE for a value (the
 * working chart's, which the birth time changes); a part that is no value of the working chart says what it is instead
 * (the Kuja readings' `undetermined` and `present; cancelled at some birth times`: model/compare `UNDETERMINED_TITLE`,
 * the title Compare gives the same reading, W16).
 */
export function Part({ on, title, vyTitle = VARIES_TITLE, children }: { on: boolean; title?: string; vyTitle?: string; children: React.ReactNode }): React.JSX.Element {
  if (!on) return title === undefined ? <>{children}</> : <span title={title}>{children}</span>
  return (
    <span className="vy" title={title === undefined ? vyTitle : `${title}. ${vyTitle}`}>
      {children}
      <span className="visually-hidden sr-text">{VARIES_SR}</span>
    </span>
  )
}

/**
 * A row's polar value (planetFacts `polarEventText`): the engine's clause in words, `no sunrise at this place`, its
 * note's sentence in the title (W15: a value never opens with `—` and goes on in words; it read `— no sunrise at this
 * place`). Where no note words it (not expected: the engine raises the birth pañcāṅga's note whenever the day has no
 * sunrise) the row is the one empty value, `—` with a spoken "none".
 */
function Polar({ why }: { why: { text: string; title: string } | null }): React.JSX.Element {
  return (
    <span className="t3 solo" title={why?.title} data-polar="">
      {why ? (
        why.text
      ) : (
        <>
          <span aria-hidden="true">—</span>
          <SrText>none</SrText>
        </>
      )}
    </span>
  )
}

/** The topocentric dual's title (panchanga §8.2, the engine's PANCHANGA_TOPOCENTRIC_DIFFERS words). */
export const TOPOCENTRIC_TITLE =
  'Topocentric dual: this limb from the chart’s topocentric Sun and Moon. The pañcāṅga shows the geocentric value (almanac convention); the planet table, the daśā seed and the tārās use the topocentric Moon.'

/**
 * The limbs whose topocentric dual (panchanga §8.2, `BirthPanchanga.topocentric`, present when positions are
 * topocentric) differs from the geocentric value the block shows, each with its topocentric value: the tithi (0..29),
 * the nakṣatra and pāda, the yoga, the Moon's sign; the karaṇa as its index (0..59) and its place beside the geocentric
 * one (`next`, `previous`, `other`). Null fields agree, or there is no dual.
 */
export function topocentricDiffers(p: Pick<BirthPanchanga, 'tithi' | 'nakshatra' | 'yoga' | 'karana' | 'moonSign' | 'topocentric'>): {
  tithi: number | null
  nakshatra: { index: number; quarter: number } | null
  yoga: number | null
  moonSign: number | null
  karana: { index: number; place: 'next' | 'previous' | 'other' } | null
} {
  const t = p.topocentric
  if (!t) return { tithi: null, nakshatra: null, yoga: null, moonSign: null, karana: null }
  const place: 'next' | 'previous' | 'other' = t.karana === (p.karana.index + 1) % 60 ? 'next' : t.karana === (p.karana.index + 59) % 60 ? 'previous' : 'other'
  const k = t.karana === p.karana.index ? null : { index: t.karana, place }
  return {
    tithi: t.tithi !== p.tithi.index ? t.tithi : null,
    nakshatra: t.nakshatra !== p.nakshatra.index || t.pada !== p.nakshatra.pada ? { index: t.nakshatra, quarter: t.pada } : null,
    yoga: t.yoga !== p.yoga.index ? t.yoga : null,
    moonSign: t.moonSign !== p.moonSign ? t.moonSign : null,
    karana: k,
  }
}

/**
 * The topocentric dual's karaṇa (the dual carries its index only). Karaṇas 0..57 (Kiṃstughna, the movable seven
 * repeating, Śakuni) are named alike under both `panchanga.karana.fixedOrder` choices, so they are a lookup of the shared
 * table (`karanaName`, display §2.4); 58 and 59 depend on that setting (Catuṣpada and Nāga, swapped by the Sūrya
 * Siddhānta), which the engine resolves and this block must not re-derive, so they are named by their place beside the
 * geocentric karaṇa (`the karaṇa after Viṣṭi`; request E6a: the dual's own resolved name).
 */
function TopoKarana({ k, geo, mode }: { k: { index: number; place: 'next' | 'previous' | 'other' }; geo: BirthPanchanga['karana']['name']; mode: LabelMode }): React.JSX.Element {
  const sm = sanskritMode(mode)
  if (k.index <= 57) return <Nm mode={sm}>{saName(karanaName(k.index + 1), mode).text}</Nm>
  if (k.place === 'other') return <Txt>another karaṇa</Txt>
  return (
    <>
      <Txt>{`the karaṇa ${k.place === 'next' ? 'after' : 'before'}`}</Txt> <Nm mode={sm}>{karanaLabel(geo, mode)}</Nm>
    </>
  )
}

/**
 * The Calendar row's note: the kv keys it names (Māsa, Ayana, Ṛtu) are the UI's IAST vocabulary in every mode, so the
 * note writes them as the keys do.
 */
export const CALENDAR_NOTE = 'for the māsa, year, ayana and ṛtu'

/** The ghaṭī units, Sanskrit terms in the label mode's script. */
const UNITS = {
  ghati: { en: 'ghati', iast: 'ghaṭī', hi: 'घटी' },
  vighati: { en: 'vighati', iast: 'vighaṭī', hi: 'विघटी' },
} as const satisfies Record<string, Tri>

/**
 * The saṃkrānti that opens each sidereal ayana, a Sanskrit term: IAST in the English and IAST modes, Devanagari in the
 * Devanagari mode (`model/names` `sanskritMode`: one transliteration of a Sanskrit word in the whole app, so English
 * mode writes `Makara saṃkrānti` beside its `Dhaniṣṭhā`, never an ASCII spelling of it).
 */
const AYANA_SANKRANTI: Readonly<Record<'uttarayana' | 'dakshinayana', { iast: string; hi: string }>> = {
  uttarayana: { iast: 'Makara saṃkrānti', hi: 'मकर संक्रान्ति' },
  dakshinayana: { iast: 'Karka saṃkrānti', hi: 'कर्क संक्रान्ति' },
}

/**
 * The boundary an ayana is reckoned from (panchanga §14.3), as the Pañcāṅga view words it (model/panchangaDay
 * `AYANA_SYSTEM_WORDS`): the English `from`, then the saṃkrānti, a Sanskrit term in the label mode's script with its
 * own language tag (`from` + `Makara saṃkrānti` sa-Latn, `मकर संक्रान्ति` sa-Deva, DESIGN I8 via `langOf`); the solstices
 * are English words.
 */
export function ayanaFrom(system: 'sidereal' | 'tropical', ayana: 'uttarayana' | 'dakshinayana', mode: LabelMode): { pre: string; term: string | null; lang: string | undefined } {
  if (system === 'tropical') return { pre: AYANA_SYSTEM_WORDS.tropical[ayana], term: null, lang: undefined }
  const sm = sanskritMode(mode)
  return { pre: 'from', term: AYANA_SANKRANTI[ayana][sm], lang: langOf(sm) }
}

/** The sunrise definition as Home's Today panel names it (`Hindu geometric`); the full label goes in the title. */
const SUNRISE_WORDS: Readonly<Record<SunriseDefinition, string>> = SUNRISE_SHORT

/**
 * The rule each saṃvatsara is named by (panchanga §13.2, §13.4; the north one per `panchanga.samvatsara.north`), for
 * the names' `title`, in the Pañcāṅga view's words.
 */
export const SAMVATSARA_NORTH_RULE: Readonly<Record<PanchangaSettings['samvatsara']['north'], string>> = {
  jovianAtMeshaSankranti: 'Northern saṃvatsara: the Jovian year current at Meṣa saṃkrānti names the Vikrama year',
  fixedOffset: 'Northern saṃvatsara: a fixed offset from the Vikrama year (Vikrama + 9)',
}
export const SAMVATSARA_SOUTH_RULE = 'Southern saṃvatsara: the 60-year cycle counted from Caitra (Śaka + 11)'

const GHATI_UNIT: Readonly<Record<IshtakalaGhatiUnit, string>> = {
  mean24min: '1 ghaṭī = 24 minutes',
  dayFraction: '1 ghaṭī = 1/60 of the day from sunrise to the next sunrise',
}

/**
 * The zone an instant of the birth day is written on, and its name: a birthplace clock (`clock`) reads the segment in
 * force at the instant (`spanZone` over the one instant, as the Dashas view reads its spans), named by its zone's
 * abbreviation, the birth's own label on the birth's offset (`LMT UTC+05:53:28`), else the segment's offset; a sunrise
 * or an end time after the birthplace changed its clock is never labelled with the birth's offset (U3-f item 8).
 */
export function birthTimeZone(jd: number, zone: ZoneSpec, countryCode: string | null | undefined, time: { offsetMinutes: number | null; utcIso: string | null }): { zone: ZoneSpec; name: string } {
  const z = spanZone(zone, jd, jd, time.offsetMinutes, birthUtcMs(time))
  return { zone: z, name: zoneAbbr(jd, z, countryCode, null) ?? z.label }
}

/**
 * A time on the birth day's clock (`birthDayTime`: `05:52`, `05:52 +1d`), the full instant in `title`, led by `what`
 * where the row names it (`Sunrise 1980-03-15 06:22:41 IST`). `jd` is read as UTC: an event's instant as the engine
 * gives it, the chart's own instant from its UTC echo (`eventJd`), so the Sunrise row and the working moment it is
 * read alike. `birthTimeShown` is the reading; `BirthTime` draws it.
 */
export interface BirthAt {
  zone: ZoneSpec
  day: string
  countryCode: string | undefined
  time: ChartResult['time']
}
export function birthTimeShown(jd: number, at: BirthAt, d: Pick<DisplaySettings, 'format'>): DayTime {
  const j = eventJd(jd, at.time)
  const z = birthTimeZone(j, at.zone, at.countryCode, at.time)
  return birthDayTime(j, z.zone, at.day, d, z.name)
}
export function BirthTime({ jd, zone, day, countryCode, time, what }: { jd: number; what?: string } & BirthAt): React.JSX.Element {
  const { display } = useApp()
  const c = birthTimeShown(jd, { zone, day, countryCode, time }, display)
  return (
    <span className="num" title={what ? `${what} ${c.title}` : c.title}>
      {c.time}
      {c.plus && ` ${c.plus}`}
    </span>
  )
}

export function PanchangaBlock({ chart, zone }: { chart: ChartResult; zone: ZoneSpec }): React.JSX.Element {
  const { display, mode, calc } = useApp()
  /**
   * The mode a Sanskrit name or term is written in (`model/names` `sanskritMode`): IAST in English mode too, as the
   * names module writes the tithi, nakṣatra, yoga, karaṇa and māsa beside them, so the block has one transliteration
   * (round 4 mixed `Kṛṣṇa Trayodaśī` and `Phālguna` with `amanta`, `Siddharthi`, `Uttarayana`, `Shishira`).
   */
  const sm = sanskritMode(mode)
  const p = chart.panchanga
  const numerals = display.format.numerals
  const n = (x: number | string): string => toNumerals(String(x), numerals)
  const day = birthDayOf(chart, zone)
  /** An end time: `until 07:04`, `until 05:52 +1d`. */
  const at = { zone, day, countryCode: chart.input.place.countryCode, time: chart.time }
  const until = (jd: number): React.JSX.Element => (
    <>
      {BIRTH_WORDS.until} <BirthTime jd={jd} {...at} />
    </>
  )
  const scriptMode: LabelMode = display.labels.script === 'hi' ? 'hi' : 'en'
  /** A graha abbreviation as the charts write it (Devanagari runs tagged). */
  const ab = (g: Parameters<typeof pointAbbr>[0]): React.JSX.Element => (
    <Nm mode={scriptMode} title={pointEnglish(g)}>
      {pointAbbr(g, display)}
    </Nm>
  )
  const lordOf = (g: Parameters<typeof pointAbbr>[0]): React.JSX.Element => (
    <>
      {BIRTH_WORDS.lord} {ab(g)}
    </>
  )
  const tithi1 = p.tithi.index + 1
  const masaShow = calc.panchanga.masa.display
  const ik = chart.time.ishtakala
  const chartMode = chart.ayanamsa.mode
  const calMode = p.calendarAyanamsa
  const showBasis = !!calMode && !!p.basis && calMode !== chartMode
  const basisOf = (limb: 'nakshatra' | 'yoga' | 'moonSign' | 'sunSign'): React.JSX.Element | null => {
    if (!showBasis || !p.basis || !calMode) return null
    const m: AyanamsaMode = p.basis[limb] === 'chart' ? chartMode : calMode
    return (
      <span className="basis" title="The ayanāṃśa this limb is computed with">
        <Txt>{ayanamsaName(m)}</Txt>
      </span>
    )
  }
  const ayDisplay = chart.settings.core.ayanamsa.display
  const f = angleFmt(display)
  // the working moment's value, marked where its range over the birth date prints two values (UT-8.1, C149)
  const ayVaries = ayanamsaVariesTitle(chart, (d) => angleText(d, f))
  const northRule = SAMVATSARA_NORTH_RULE[chart.settings.panchanga.samvatsara.north]
  /** `12 ghaṭīs`: the unit in the label mode (Devanagari has no plural ending here: `१२ घटी`). */
  const plural = (k: number, w: Tri): React.JSX.Element => <Nm mode={sm}>{k === 1 || mode === 'hi' ? tri(w, sm) : `${tri(w, sm)}s`}</Nm>
  /** A māsa with its reckoning (`Phālguna amānta`); `sep`: the separator to the next one, muted with the reckoning. */
  const masa = (m: { name: number; adhika: boolean }, w: Tri, sep: boolean): React.JSX.Element => (
    <span className="nw">
      <Nm mode={sm}>{masaLabel(m.name, m.adhika, mode)}</Nm>{' '}
      <span className="t3 solo">
        <Nm mode={sm}>{tri(w, sm)}</Nm>
        {sep && ' ·'}
      </span>
    </span>
  )
  const ayanaWords = p.ayanaSystem ? ayanaFrom(p.ayanaSystem, p.ayana, mode) : null
  /** Unknown birth time (UT-7): a limb the birth time decides (`panchanga.<limb>`) is greyed (`Dd`). */
  const vy = (...limbs: string[]): boolean => limbs.some((l) => factVaries(chart, `panchanga.${l}`))
  // The topocentric dual (panchanga §8.2, S5 E6a): a limb whose topocentric value differs is named beside the
  // geocentric one, labelled, in the same aside grammar.
  const topo = topocentricDiffers(p)
  // A polar day (SUNRISE_POLAR): what the engine's notes say is missing, in their words (planetFacts `polarEventText`)
  const noSunrise = p.sun.sunrise === null || p.vara === null ? polarEventText(chart, 'sunrise') : null
  const noSunset = p.sun.sunset === null ? polarEventText(chart, 'sunset') : null
  const topoFact = (key: string, value: React.ReactNode): React.JSX.Element => (
    <span key={key} className="topo" data-topo={key} title={TOPOCENTRIC_TITLE}>
      {BIRTH_WORDS.topocentric} {value}
    </span>
  )
  return (
    <dl className="kv panchanga-dl">
      <dt>
        <Nm mode="iast">Vāra</Nm>
      </dt>
      <Dd v={vy('vara')}>
        {p.vara ? (
          <>
            <Nm>{varaLabel(p.vara.index, mode)}</Nm>
            <Facts lead items={[lordOf(p.vara.lord), p.vara.differsFromCivil && `${BIRTH_WORDS.civil} ${weekdayEnglish(p.vara.civilWeekday)}`]} />
          </>
        ) : (
          <Polar why={noSunrise} />
        )}
      </Dd>
      <dt>
        <Nm mode="iast">Tithi</Nm>
      </dt>
      <Dd v={vy('tithi', 'paksha')}>
        <Nm mode={sm}>{tithiLabel(tithi1, mode)}</Nm>
        <Facts wrap items={[until(p.tithi.end), topo.tithi !== null && topoFact('tithi', <Nm mode={sm}>{tithiLabel(topo.tithi + 1, mode)}</Nm>)]} />
      </Dd>
      <dt>
        <Nm mode="iast">Nakṣatra</Nm>
      </dt>
      <Dd v={vy('nakshatra')}>
        <span className="nw">
          <Nm mode={nakshatraMode(display)}>{nakshatraName(p.nakshatra.index, display)}</Nm> <span className="num">{n(p.nakshatra.pada)}</span>
        </span>
        <Facts
          wrap
          items={[
            until(p.nakshatra.end),
            lordOf(p.nakshatra.lord),
            basisOf('nakshatra'),
            topo.nakshatra !== null &&
              topoFact(
                'nakshatra',
                <span className="nw">
                  <Nm mode={nakshatraMode(display)}>{nakshatraName(topo.nakshatra.index, display)}</Nm> <span className="num">{n(topo.nakshatra.quarter)}</span>
                </span>,
              ),
          ]}
        />
      </Dd>
      <dt>
        <Nm mode="iast">Yoga</Nm>
      </dt>
      <Dd v={vy('yoga')}>
        <Nm mode={sm}>{yogaLabel(p.yoga.index, mode)}</Nm>
        <Facts wrap items={[until(p.yoga.end), basisOf('yoga'), topo.yoga !== null && topoFact('yoga', <Nm mode={sm}>{yogaLabel(topo.yoga, mode)}</Nm>)]} />
      </Dd>
      <dt>
        <Nm mode="iast">Karaṇa</Nm>
      </dt>
      <Dd v={vy('karana')}>
        <Nm mode={sm}>{karanaLabel(p.karana.name, mode)}</Nm>
        <Facts wrap items={[until(p.karana.end), topo.karana !== null && topoFact('karana', <TopoKarana k={topo.karana} geo={p.karana.name} mode={mode} />)]} />
      </Dd>
      <dt>Sunrise</dt>
      {/* W14: the time is the birth's Vedic day's sunrise, which the birth time decides (a birth before it reads the
          previous day's, `06:19 −1d`); the convention beside it is the setting's name and never varies, so the time
          alone is marked and the aside keeps its ink */}
      <dd>
        {p.sun.sunrise === null ? (
          <Part on={vy('sun')}>
            <Polar why={noSunrise} />
          </Part>
        ) : (
          <>
            <Part on={vy('sun')}>
              <BirthTime jd={p.sun.sunrise} what="Sunrise" {...at} />
            </Part>
            <Facts
              items={[
                <span key="d" title={`Sunrise: ${SUNRISE_DEFINITION_LABELS[p.sun.definition]}`}>
                  {SUNRISE_WORDS[p.sun.definition]}
                </span>,
              ]}
            />
          </>
        )}
      </dd>
      {(p.sun.sunset !== null || noSunset !== null) && (
        <>
          <dt>Sunset</dt>
          <Dd v={vy('sun')}>{p.sun.sunset === null ? <Polar why={noSunset} /> : <BirthTime jd={p.sun.sunset} what="Sunset" {...at} />}</Dd>
        </>
      )}
      <dt>Moon</dt>
      <Dd v={vy('moonSign')}>
        <Nm>{signName(p.moonSign, mode)}</Nm>
        <Facts lead items={[basisOf('moonSign'), topo.moonSign !== null && topoFact('moonSign', <Nm>{signName(topo.moonSign, mode)}</Nm>)]} />
      </Dd>
      <dt>Sun</dt>
      <Dd v={vy('sunSign')}>
        <Nm>{signName(p.sunSign, mode)}</Nm>
        <Facts lead items={[basisOf('sunSign')]} />
      </Dd>
      <dt>
        <Nm mode="iast">Māsa</Nm>
      </dt>
      <Dd v={vy('masa')}>
        {masaShow !== 'purnimanta' && masa(p.masa.amanta, MASA_SYSTEM_WORDS.amanta, masaShow === 'both')}
        {masaShow === 'both' && ' '}
        {masaShow !== 'amanta' && masa(p.masa.purnimanta, MASA_SYSTEM_WORDS.purnimanta, false)}
      </Dd>
      <dt>
        <Nm mode="iast">Saṃvat</Nm>
      </dt>
      <Dd v={vy('year')}>
        {/* the Pañcāṅga view's and Home's order: Śaka, then Vikrama with its Caitrādi reckoning, one script per value */}
        <Units
          items={[
            <>
              <Nm mode={sm}>{eraName('shaka', sm)}</Nm> <span className="num">{n(p.year.shaka)}</span>
            </>,
            <>
              <Nm mode={sm}>{eraName('vikrama', sm)}</Nm> <span className="num">{n(p.year.vsChaitradi)}</span>{' '}
              {/* one word space, as the Māsa row's reckoning (solo: no aside margin on top of the space) */}
              <span className="t3 solo">
                <Nm mode={sm}>{tri(ERA_WORDS.chaitradi, sm)}</Nm>
              </span>
            </>,
          ]}
        />
      </Dd>
      <dt>
        <Nm mode="iast">Saṃvatsara</Nm>
      </dt>
      <Dd v={vy('year')}>
        {/* the Pañcāṅga view's order: the southern, then the northern */}
        <Units
          items={[
            <span key="s" title={SAMVATSARA_SOUTH_RULE}>
              <Nm mode={sm}>{samvatsaraName(p.year.samvatsaraSouth, sm)}</Nm> <span className="t3 solo">{BIRTH_WORDS.south}</span>
            </span>,
            <span key="n" title={northRule}>
              <Nm mode={sm}>{samvatsaraName(p.year.samvatsaraNorth, sm)}</Nm> <span className="t3 solo">{BIRTH_WORDS.north}</span>
            </span>,
          ]}
        />
      </Dd>
      <dt>
        <Nm mode="iast">Ayanāṃśa</Nm>
      </dt>
      <dd>
        {/* The Varies mark on the value, its words after the kind, as the status bar says them (U1 C149): `… 28 seconds
            true, varies with birth time`, never `… varies with birth time true`. */}
        <span className="nw">
          <Txt>{ayanamsaName(chartMode)}</Txt>{' '}
          {ayVaries !== null ? (
            <span className="vy" title={ayVaries}>
              <Spoken text={angleText(chart.ayanamsa.displayDeg, f)} spoken={angleSpoken(chart.ayanamsa.displayDeg, f)} className="num" />
            </span>
          ) : (
            <Spoken text={angleText(chart.ayanamsa.displayDeg, f)} spoken={angleSpoken(chart.ayanamsa.displayDeg, f)} className="num" />
          )}
        </span>
        <Facts items={[ayDisplay === 'mean' ? BIRTH_WORDS.mean : BIRTH_WORDS.true]} />
        {ayVaries !== null && <span className="visually-hidden sr-text">{VARIES_SR}</span>}
      </dd>
      {showBasis && calMode && (
        <>
          <dt>Calendar</dt>
          <dd>
            <Txt>{ayanamsaName(calMode)}</Txt>
            <Aside>{CALENDAR_NOTE}</Aside>
          </dd>
        </>
      )}
      <dt>
        <Nm mode="iast">Ayana</Nm>
      </dt>
      {/* the reckoning (`from Makara saṃkrānti`) drops to the next line whole, flush, where the column is narrower than
          `Uttarāyaṇa from Makara saṃkrānti` (205 px at 1440 beside the inspector's summary): `.pre-aside` */}
      <Dd v={vy('ayana')}>
        <Nm mode={sm} className={ayanaWords ? 'pre-aside' : undefined}>
          {ayanaName(p.ayana, sm)}
        </Nm>
        {ayanaWords && (
          <>
            {' '}
            <span className="t3 solo nw">
              {ayanaWords.pre}
              {ayanaWords.term !== null && (
                <>
                  {' '}
                  <span lang={ayanaWords.lang} className={mode === 'hi' ? 'deva' : undefined}>
                    {ayanaWords.term}
                  </span>
                </>
              )}
            </span>
          </>
        )}
      </Dd>
      <dt>
        <Nm mode="iast">Ṛtu</Nm>
      </dt>
      <Dd v={vy('ritu')}>
        <Nm mode={sm}>{rituName(p.ritu, sm)}</Nm>
        {p.rituSystem && <Facts items={[RITU_SYSTEM_WORDS[p.rituSystem]]} />}
      </Dd>
      {ik && (
        <>
          <dt>
            <Nm mode="iast">Iṣṭakāla</Nm>
          </dt>
          <dd>
            <span className="nw" title={GHATI_UNIT[ik.ghatiUnit]}>
              <span className="num">{n(ik.input.ghati)}</span> {plural(ik.input.ghati, UNITS.ghati)} <span className="num">{n(ik.input.vighati)}</span>{' '}
              {plural(ik.input.vighati, UNITS.vighati)}
            </span>
            <Facts items={[BIRTH_WORDS.asEntered]} />
          </dd>
        </>
      )}
    </dl>
  )
}
