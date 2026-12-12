/**
 * The intake sheet's field model (plan I1; plan-fixes E3 items 2–4; plan-redesign §3.10; astro-core §4.1): the text of
 * every field, the state an edit carries without showing it (the saved offset choice and pinned resolution, the picked
 * gazetteer place, the exact fixed offset), reading the fields into a `ChartInput` with one message per field, and the
 * rules that decide when a saved offset choice may be reused without asking again. Pure.
 *
 * Offset choices (plan E3 item 3): the form always resolves with `offsetChoice: null` first. A saved choice is reused
 * silently only when it matches a candidate of that resolution and nothing that decides the offset changed since it
 * was made (`timeBasisKey`: date, time, zone, time mode, coordinates and the active `lmtPolicy`). Otherwise the
 * resolution dialog asks, with the saved choice labelled when it is still a candidate. A stale choice is never sent to
 * the engine. After any resolution by a choice, `freezeOffsetChoice` records it on the input that is saved.
 */
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/constants'
import { formatClock, toNumerals, type Numerals } from '@shared/format'
import type {
  ChartInput,
  ClockTimeMode,
  LmtPolicy,
  OffsetChoice,
  PinnedResolution,
  Place,
  TimeAccuracyMin,
  TimeMode,
  TimeResolution,
  TimeSource,
} from '@shared/types'
import { accuracyText, latLonText } from './format'
import { placeMeta } from './intakeChecks'
import {
  clockText,
  formatOffsetInput,
  parseAngleText,
  parseDateText,
  parseElevationText,
  parseGhatiText,
  parseOffsetText,
  parseTimeText,
  parseVighatiText,
  parseZoneText,
  valueOf,
  type AngleReading,
  type ClockTime,
  type DateOrder,
  type DateReading,
  type Reading,
  type TimeReading,
} from './parseInput'

export { formatOffsetInput } from './parseInput'

/** The hidden state an edit carries from the chart it opened (plan E3 item 3). */
export interface CarriedResolution {
  offsetChoice: OffsetChoice | null
  pinnedResolution: PinnedResolution | null
  /** `timeBasisKey` of the opened input under the lmtPolicy it was resolved with; null when that policy is unknown. */
  basis: string | null
  /** `dateZoneKey` of the opened input: the birth date and zone its offset choice was made for. */
  dateZone: string
  /** The opened chart's exact `fixedOffsetMinutes` and the text the field showed for it. */
  fixedOffset: { text: string; minutes: number } | null
}

export interface BirthFields {
  name: string
  /** Any date form (`parseDateText`). Under `ishtakala`: the civil date of the sunrise that begins the Vedic day. */
  date: string
  /** Any time form (`parseTimeText`); not read when the time is unknown or under `ishtakala`. */
  time: string
  /** False: the birth time is unknown (unknown-time UT-1). */
  timeKnown: boolean
  /** null: not recorded (`core.birthTimeUncertaintySec` applies). */
  timeAccuracyMin: TimeAccuracyMin | null
  /** null: not recorded. */
  timeSource: TimeSource | null
  placeName: string
  lat: string
  lon: string
  elevation: string
  tz: string
  timeMode: TimeMode
  /** The UTC offset under `fixedOffset`. Empty until filled (never a constant prefill: plan-redesign §3.10, D35). */
  fixedOffset: string
  /** Under `ishtakala`: whole ghaṭīs since sunrise. */
  ghati: string
  /** Under `ishtakala`: vighaṭīs within the ghaṭī (blank = 0). */
  vighati: string
  notes: string
  tags: string[]
  /**
   * The gazetteer place last picked (or the edited chart's place). Its admin area, country and GeoNames id go into the
   * chart while the coordinates stay within PLACE_DRIFT_KM of it (intakeChecks `placeMeta`).
   */
  picked: Place | null
  carried: CarriedResolution | null
}

export const EMPTY_FIELDS: BirthFields = {
  name: '',
  date: '',
  time: '',
  timeKnown: true,
  timeAccuracyMin: null,
  timeSource: null,
  placeName: '',
  lat: '',
  lon: '',
  // Not given until a place is picked or a figure typed (a blank is stored as not known, null, which the engine reads as
  // 0 m; never as a typed-looking `0`).
  elevation: '',
  tz: '',
  timeMode: 'zone',
  fixedOffset: '',
  ghati: '',
  vighati: '',
  notes: '',
  tags: [],
  picked: null,
  carried: null,
}

/** Empty fields for a new chart, in the default time mode of the settings (`core.time.mode`). */
export function newFields(mode: ClockTimeMode): BirthFields {
  return { ...EMPTY_FIELDS, tags: [], timeMode: mode }
}

/** The wall time stored when the birth time is unknown (unknown-time UT-1: "The intake stores 12:00:00"). */
export const UNKNOWN_TIME_STORED: ClockTime = { hour: 12, minute: 0, second: 0 }

/** IPC limits on chart input text (src/main/validate/engine.ts, places.ts). */
export const NAME_MAX = 200
export const PLACE_NAME_MAX = 300
export const NOTES_MAX = 20000
export const TAGS_MAX = 50
export const TAG_MAX = 64

/** OffsetChoice: "must equal (to 1e-9) one of the candidates" (types/time.ts, astro-core §4.3). */
export const OFFSET_MATCH_TOL = 1e-9

const iso = (d: { year: number; month: number; day: number }): string =>
  `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`

/**
 * A stored number as field text that reads back to the same number. `String` writes magnitudes below 1e-6 with an
 * exponent (`1e-7`), which the angle fields do not read; the same shortest digits are written out in full instead.
 */
export function numberText(x: number): string {
  const s = String(x)
  const m = /^(-?)(\d)(?:\.(\d+))?e-(\d+)$/.exec(s)
  return m ? `${m[1]}0.${'0'.repeat(Number(m[4]) - 1)}${m[2]}${m[3] ?? ''}` : s
}

/**
 * A place's elevation as the elevation field holds it: its figure (`numberText`), or blank for an elevation that is not
 * known (null: a gazetteer place GeoNames gives none for), which reads back as not known, never as a typed `0`.
 */
export function elevationFieldText(m: number | null): string {
  return m === null ? '' : numberText(m)
}

/**
 * Everything that decides the UTC offset of an input, as one comparable string: time mode, known/unknown, date and
 * time, zone, latitude and longitude, fixed offset, iṣṭakāla count, and the lmtPolicy it was (or will be) resolved
 * under. Latitude is included because the territory rules of astro-core §4.4 LM-10 read it.
 */
export function timeBasisKey(input: ChartInput, lmtPolicy: LmtPolicy): string {
  const d = input.dateTime
  return JSON.stringify([
    input.timeMode,
    input.timeKnown !== false,
    iso(d),
    clockText(d),
    input.place.tz,
    input.place.lat,
    input.place.lon,
    input.timeMode === 'fixedOffset' ? (input.fixedOffsetMinutes ?? null) : null,
    input.timeMode === 'ishtakala' ? (input.ishtakala ?? null) : null,
    lmtPolicy,
  ])
}

/**
 * The fields of a saved chart opened for editing. `lmtPolicy` is the policy the chart was resolved under (its saved
 * settings snapshot); without it a saved offset choice or pin is never reused silently.
 */
export function fieldsFromInput(input: ChartInput, lmtPolicy?: LmtPolicy): BirthFields {
  const ik = input.timeMode === 'ishtakala' ? input.ishtakala : undefined
  const known = input.timeKnown !== false
  const fixed = input.fixedOffsetMinutes
  return {
    name: input.name,
    date: iso(ik ? ik.vedicDayDate : input.dateTime),
    // An iṣṭakāla chart's dateTime is the engine's echo, possibly on the next civil date: never offered as a clock time.
    time: known && !ik ? clockText(input.dateTime) : '',
    timeKnown: known,
    timeAccuracyMin: input.timeAccuracyMin ?? null,
    timeSource: input.timeSource ?? null,
    placeName: input.place.name,
    lat: numberText(input.place.lat),
    lon: numberText(input.place.lon),
    elevation: elevationFieldText(input.place.elevation),
    tz: input.place.tz,
    timeMode: input.timeMode,
    fixedOffset: fixed !== undefined ? formatOffsetInput(fixed) : '',
    ghati: ik ? numberText(ik.ghati) : '',
    vighati: ik ? numberText(ik.vighati) : '',
    notes: input.notes ?? '',
    tags: [...(input.tags ?? [])],
    picked: { ...input.place },
    carried: {
      offsetChoice: input.offsetChoice ?? null,
      pinnedResolution: input.pinnedResolution ?? null,
      basis: lmtPolicy ? timeBasisKey(input, lmtPolicy) : null,
      dateZone: dateZoneKey(input),
      fixedOffset: fixed !== undefined ? { text: formatOffsetInput(fixed), minutes: fixed } : null,
    },
  }
}

/** The fields after picking a gazetteer place (the alias it matched is shown in the results only, never stored). */
export function applyPlace(f: BirthFields, p: Place): BirthFields {
  return { ...f, placeName: p.name, lat: numberText(p.lat), lon: numberText(p.lon), elevation: elevationFieldText(p.elevation), tz: p.tz, picked: p }
}

/**
 * The fields after the coordinates were replaced (a pasted pair, or a gazetteer place's own). The name, zone and
 * picked place stay: when the new point is far from the picked place, the intake says so (`placeDrift`).
 */
export function applyCoordinates(f: BirthFields, lat: number, lon: number): BirthFields {
  return { ...f, lat: numberText(lat), lon: numberText(lon) }
}

/** What each field reads as (the echo under it). Fields that the time mode does not use are still read. */
export interface FieldReadings {
  date: Reading<DateReading>
  time: Reading<TimeReading>
  lat: Reading<AngleReading>
  lon: Reading<AngleReading>
  elevation: Reading<number>
  tz: Reading<string>
  fixedOffset: Reading<number>
  ghati: Reading<number>
  vighati: Reading<number>
}

/** `display.format.dateOrder` default (day first). */
const DEFAULT_DATE_ORDER: DateOrder = DEFAULT_DISPLAY_SETTINGS.format.dateOrder

/** Read every field (see parseInput). The exact offset of an edited chart is kept while its text is unchanged. */
export function readFields(f: BirthFields, dateOrder: DateOrder = DEFAULT_DATE_ORDER): FieldReadings {
  const exact = f.carried?.fixedOffset
  return {
    date: parseDateText(f.date, dateOrder),
    time: parseTimeText(f.time),
    lat: parseAngleText(f.lat, 'lat'),
    lon: parseAngleText(f.lon, 'lon'),
    elevation: parseElevationText(f.elevation),
    tz: parseZoneText(f.tz),
    fixedOffset: exact && f.fixedOffset.trim() === exact.text ? { kind: 'ok', value: exact.minutes } : parseOffsetText(f.fixedOffset),
    ghati: parseGhatiText(f.ghati),
    vighati: parseVighatiText(f.vighati),
  }
}

export type BirthField = 'name' | 'date' | 'time' | 'placeName' | 'lat' | 'lon' | 'elevation' | 'tz' | 'fixedOffset' | 'ghati' | 'vighati' | 'notes' | 'tags'
export type FieldErrors = Partial<Record<BirthField, string>>

export interface BuildOptions {
  /** `display.format.dateOrder`; default day first. */
  dateOrder?: DateOrder
  /** The active `core.time.lmtPolicy`: when given and nothing time-related changed, the edited chart's pin is kept. */
  lmtPolicy?: LmtPolicy
}

/** `a`, `a and b`, `a, b and c`. */
function listText(xs: readonly string[]): string {
  const head = xs.slice(0, -1)
  const last = xs.slice(-1).join('')
  return head.length === 0 ? last : `${head.join(', ')} and ${last}`
}

/** Tags as stored: trimmed, inner spaces collapsed, empties dropped, duplicates (ignoring case) dropped, order kept. */
export function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of tags) {
    const t = raw.replace(/\s+/g, ' ').trim()
    if (t === '' || seen.has(t.toLowerCase())) continue
    seen.add(t.toLowerCase())
    out.push(t)
  }
  return out
}

/** The tags after typing `text` into the tag field (commas or semicolons separate tags). */
export function addTags(tags: readonly string[], text: string): string[] {
  return normalizeTags([...tags, ...text.split(/[,;]/)])
}

/**
 * Validate the fields and build the ChartInput (astro-core §4.1). `errors` holds one sentence per field that keeps the
 * chart from being computed; `readings` what each field reads as. The input always has `offsetChoice: null` (see the
 * module comment); the edited chart's pinned resolution is kept only when `opts.lmtPolicy` is given and nothing
 * time-related changed.
 */
export function buildInput(f: BirthFields, opts: BuildOptions = {}): { input: ChartInput | null; errors: FieldErrors; readings: FieldReadings } {
  const r = readFields(f, opts.dateOrder)
  const errors: FieldErrors = {}
  const ik = f.timeMode === 'ishtakala'
  const need = <T>(field: BirthField, reading: Reading<T>, missing: string | null): T | null => {
    if (reading.kind === 'ok') return reading.value
    if (reading.kind === 'error') errors[field] = reading.message
    else if (missing !== null) errors[field] = missing
    return null
  }

  const name = f.name.trim()
  if (name.length > NAME_MAX) errors.name = `Names are limited to ${NAME_MAX} characters.`
  const date = need('date', r.date, ik ? 'Enter the date of the sunrise that begins the Vedic day.' : 'Enter the birth date.')
  let clock: ClockTime | null = UNKNOWN_TIME_STORED
  let ghati: number | null = null
  let vighati: number | null = 0
  if (ik) {
    if (!f.timeKnown) errors.time = 'An iṣṭakāla is a known birth time: choose a clock time mode to mark the time unknown.'
    ghati = need('ghati', r.ghati, 'Enter the ghaṭīs since sunrise.')
    vighati = r.vighati.kind === 'empty' ? 0 : need('vighati', r.vighati, null)
  } else if (f.timeKnown) {
    clock = need('time', r.time, 'Enter the birth time, or mark it unknown.')
  }
  const lat = need('lat', r.lat, 'Enter the latitude, or pick a place.')
  const lon = need('lon', r.lon, 'Enter the longitude, or pick a place.')
  // A blank elevation is not known (null; the engine reads it as 0 m), never a measured 0 m (types/place).
  const elevation = r.elevation.kind === 'ok' ? r.elevation.value : null
  if (r.elevation.kind === 'error') errors.elevation = r.elevation.message
  const tz = need('tz', r.tz, 'Enter the time zone, or pick a place.')
  const offset = f.timeMode === 'fixedOffset' ? need('fixedOffset', r.fixedOffset, 'Enter the UTC offset, e.g. +05:30.') : null
  const placeName = f.placeName.trim()
  if (placeName.length > PLACE_NAME_MAX) errors.placeName = `Place names are limited to ${PLACE_NAME_MAX} characters.`
  const notes = f.notes.trim()
  if (notes.length > NOTES_MAX) errors.notes = `Notes are limited to ${NOTES_MAX.toLocaleString('en-US')} characters.`
  const tags = normalizeTags(f.tags)
  if (tags.length > TAGS_MAX) errors.tags = `A chart can carry up to ${TAGS_MAX} tags.`
  else if (tags.some((t) => t.length > TAG_MAX)) errors.tags = `Tags are limited to ${TAG_MAX} characters.`

  if (Object.keys(errors).length > 0 || date === null || clock === null || lat === null || lon === null || tz === null) {
    return { input: null, errors, readings: r }
  }
  const lt = lat.degrees
  const ln = lon.degrees
  const place: Place = { name: placeName || latLonText(lt, ln), lat: lt, lon: ln, elevation, tz, ...placeMeta(f.picked, lt, ln) }
  // Explicit members: the time reading also carries display details (`clock`, `withSeconds`) that are not input.
  const day = { year: date.date.year, month: date.date.month, day: date.date.day }
  const input: ChartInput = {
    name: name || 'Untitled chart',
    // Unknown time: 12:00:00 (UT-1). Iṣṭakāla: not read (IK-7); the engine's echo replaces it in the chart.
    dateTime: { ...day, hour: clock.hour, minute: clock.minute, second: clock.second },
    place,
    timeMode: f.timeMode,
    offsetChoice: null,
    ...(offset !== null ? { fixedOffsetMinutes: offset } : {}),
    ...(ik && ghati !== null && vighati !== null ? { ishtakala: { vedicDayDate: day, ghati, vighati } } : {}),
    ...(!f.timeKnown && !ik ? { timeKnown: false } : {}),
    ...(f.timeKnown && f.timeAccuracyMin !== null ? { timeAccuracyMin: f.timeAccuracyMin } : {}),
    ...(f.timeSource !== null ? { timeSource: f.timeSource } : {}),
    ...(notes ? { notes } : {}),
    ...(tags.length > 0 ? { tags } : {}),
  }
  const pin = f.carried?.pinnedResolution
  if (pin && f.timeMode === 'zone' && f.timeKnown && opts.lmtPolicy && f.carried?.basis === timeBasisKey(input, opts.lmtPolicy)) {
    input.pinnedResolution = pin
  }
  return { input, errors, readings: r }
}

// ---------------------------------------------------------------------------------------------------
// Offset choices (plan E3 item 3)
// ---------------------------------------------------------------------------------------------------

/** The civil date and the zone of an input, as one comparable string: what an offset choice was made for. */
export function dateZoneKey(input: Pick<ChartInput, 'dateTime' | 'place'>): string {
  return JSON.stringify([iso(input.dateTime), input.place.tz])
}

/**
 * Index of the candidate the edited chart's saved choice names (labelled "saved choice", and focused, in the dialog),
 * else -1. Only a choice saved for this birth's own date and zone is one: the reading chosen for the fold of
 * 2021-11-07 says nothing about which side of the 2021-03-14 jump a 02:30 was read on, even where the offsets agree.
 * Within the same date and zone (the time or the coordinates edited) it is still the user's word on that clock change.
 */
export function savedChoiceIndex(f: BirthFields, input: Pick<ChartInput, 'dateTime' | 'place'>, res: Pick<TimeResolution, 'candidates'>): number {
  const c = f.carried?.offsetChoice
  if (!c || f.carried?.dateZone !== dateZoneKey(input)) return -1
  return res.candidates.findIndex((x) => Math.abs(x.offsetMinutes - c.offsetMinutes) <= OFFSET_MATCH_TOL)
}

/**
 * The saved offset choice to reuse without asking, or null (plan E3 item 3): only for a known clock time in a zone,
 * when nothing that decides the offset changed since the choice was made (`timeBasisKey` under the active lmtPolicy),
 * and when it names a candidate of `res` (the resolution of `input` without a choice). The candidate's own offset is
 * returned, so the engine's match is exact.
 */
export function reusableOffsetChoice(f: BirthFields, input: ChartInput, lmtPolicy: LmtPolicy, res: Pick<TimeResolution, 'candidates'>): OffsetChoice | null {
  const carried = f.carried
  if (!carried?.offsetChoice || carried.basis === null || input.timeMode !== 'zone' || input.timeKnown === false) return null
  if (carried.basis !== timeBasisKey(input, lmtPolicy)) return null
  const i = savedChoiceIndex(f, input, res)
  const c = res.candidates[i]
  return c ? { offsetMinutes: c.offsetMinutes } : null
}

/**
 * The input to save after a resolution (plan E3 item 3, "freeze the result"): when the wall time had more than one
 * reading and one was applied (by the user's pick, or by `ambiguityResolution`), its offset is written into
 * `offsetChoice`; otherwise `offsetChoice` is null.
 */
export function freezeOffsetChoice(input: ChartInput, time: Pick<TimeResolution, 'status' | 'candidates' | 'offsetMinutes'>): ChartInput {
  const o = time.offsetMinutes
  const chose = input.timeMode === 'zone' && input.timeKnown !== false && time.status === 'ok' && time.candidates.length > 1 && o !== null
  return { ...input, offsetChoice: chose ? { offsetMinutes: o } : null }
}

// ---------------------------------------------------------------------------------------------------
// Edits: what changed, dirty state
// ---------------------------------------------------------------------------------------------------

/** What identifies a chart's birth (plan E3 item 1: changing any of them asks "Replace / Save as new"). */
export type IdentityFacet = 'name' | 'date' | 'time' | 'place' | 'zone' | 'timeMode'

const FACET_WORDS: Record<IdentityFacet, string> = {
  name: 'name',
  date: 'birth date',
  time: 'birth time',
  place: 'place',
  zone: 'time zone',
  timeMode: 'time mode',
}

const dateOfInput = (i: ChartInput): string => iso(i.timeMode === 'ishtakala' && i.ishtakala ? i.ishtakala.vedicDayDate : i.dateTime)
const timeOfInput = (i: ChartInput): string => {
  if (i.timeMode === 'ishtakala') return i.ishtakala ? `ik ${i.ishtakala.ghati} ${i.ishtakala.vighati}` : 'ik'
  return i.timeKnown === false ? 'unknown' : clockText(i.dateTime)
}

/** The identity facets that differ between the chart as opened and as it would be saved, in a fixed order. */
export function identityChanges(before: ChartInput, after: ChartInput): IdentityFacet[] {
  const out: IdentityFacet[] = []
  const a = before.place
  const b = after.place
  if (before.name.trim() !== after.name.trim()) out.push('name')
  if (dateOfInput(before) !== dateOfInput(after)) out.push('date')
  if (timeOfInput(before) !== timeOfInput(after)) out.push('time')
  if (a.name !== b.name || a.lat !== b.lat || a.lon !== b.lon || a.elevation !== b.elevation) out.push('place')
  if (a.tz !== b.tz) out.push('zone')
  if (before.timeMode !== after.timeMode || (after.timeMode === 'fixedOffset' && before.fixedOffsetMinutes !== after.fixedOffsetMinutes)) out.push('timeMode')
  return out
}

/** `The name and birth date changed.` for the Replace / Save-as-new dialog; empty for no change. */
export function identityChangeText(facets: readonly IdentityFacet[]): string {
  if (facets.length === 0) return ''
  const words = listText(facets.map((x) => FACET_WORDS[x]))
  return `The ${words} changed.`
}

const VISIBLE: readonly (keyof BirthFields)[] = [
  'name',
  'date',
  'time',
  'timeKnown',
  'timeAccuracyMin',
  'timeSource',
  'placeName',
  'lat',
  'lon',
  'elevation',
  'tz',
  'timeMode',
  'fixedOffset',
  'ghati',
  'vighati',
  'notes',
  'tags',
]

/** Whether any field the user sees differs (the dirty guard and "Draft kept if you close"). Hidden state is ignored. */
export function fieldsDiffer(a: BirthFields, b: BirthFields): boolean {
  return VISIBLE.some((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
}

/** True when nothing has been entered beyond a new form's defaults (the time mode is not counted). */
export function isBlankDraft(f: BirthFields): boolean {
  return !fieldsDiffer(f, { ...EMPTY_FIELDS, timeMode: f.timeMode })
}

// ---------------------------------------------------------------------------------------------------
// Time uncertainty and source (DESIGN §5 Intake sheet; plan E12 item 2)
// ---------------------------------------------------------------------------------------------------

/**
 * The uncertainty control's options. DESIGN's `window` option is omitted: `ChartInput` has no window field
 * (SCOPE: design elements without contract support are absent). A minutes label is the one uncertainty text the chart
 * header's chip, Home's rows and the prose write (ruling W11: model/format `accuracyText`, `±15 min`, its figure bound to
 * its unit by a no-break space), never a typed copy: the control wrote `±15 min` with an ordinary space beside the
 * banner's, the sheet's and the inspector's U+00A0, and once `±15m` beside the preview's Daśā balance, whose `m` is
 * months (`12y 6m 14d`).
 */
export type UncertaintyValue = 'exact' | '5' | '15' | '30' | '60' | 'unknown'
const minutesOption = (n: Exclude<TimeAccuracyMin, 0>): { value: UncertaintyValue; label: string } => ({
  value: String(n) as UncertaintyValue,
  // non-null: accuracyText is null only for an exact time (0) or an unknown one, neither of which reaches here
  label: accuracyText({ timeAccuracyMin: n })!,
})
export const UNCERTAINTY_OPTIONS: readonly { value: UncertaintyValue; label: string }[] = [
  { value: 'exact', label: 'exact' },
  minutesOption(5),
  minutesOption(15),
  minutesOption(30),
  minutesOption(60),
  { value: 'unknown', label: 'unknown' },
]

/**
 * The uncertainty control's choices as the sheet shows them (ruling W11; display §4.4: every output string goes through
 * `toNumerals`, digits only, the unit letters staying Latin). A minutes label and its title carry the figure in the
 * display's numerals, as the Sensitivity head and sentence beside the control (intakeView `uncertaintyText`), the chart
 * header's Time chip and Home's rows write it: `±१५ min` under Devanagari numerals, never a Latin `±15 min` beside a
 * `±१५ min window`. An iṣṭakāla is a known birth time (`buildInput`), so its row has no `unknown`. `settingsDefault` is
 * the segment of the Settings default when no uncertainty is recorded (it shows checked; its title says so), else null.
 */
export function uncertaintyChoices(opts: {
  ishtakala: boolean
  numerals: Numerals
  settingsDefault: UncertaintyValue | null
}): { value: UncertaintyValue; label: string; title: string }[] {
  return UNCERTAINTY_OPTIONS.filter((o) => !opts.ishtakala || o.value !== 'unknown').map((o) => {
    const label = toNumerals(o.label, opts.numerals)
    const says = o.value === 'unknown' ? 'The birth time is not known' : o.value === 'exact' ? 'The time is exact to the second' : `Known to within ${label.slice(1)}`
    return { value: o.value, label, title: `${says}${o.value === opts.settingsDefault ? ' (the default from Settings)' : ''}` }
  })
}

/** The control's value for the fields; null when no uncertainty was recorded. */
export function uncertaintyOf(f: Pick<BirthFields, 'timeKnown' | 'timeAccuracyMin'>): UncertaintyValue | null {
  if (!f.timeKnown) return 'unknown'
  if (f.timeAccuracyMin === null) return null
  return f.timeAccuracyMin === 0 ? 'exact' : (String(f.timeAccuracyMin) as UncertaintyValue)
}

/** The fields after choosing an uncertainty (`null` clears it). */
export function withUncertainty(f: BirthFields, v: UncertaintyValue | null): BirthFields {
  if (v === 'unknown') return { ...f, timeKnown: false, timeAccuracyMin: null }
  const acc: TimeAccuracyMin | null = v === null ? null : v === 'exact' ? 0 : (Number(v) as TimeAccuracyMin)
  return { ...f, timeKnown: true, timeAccuracyMin: acc }
}

export const TIME_SOURCE_LABELS: Readonly<Record<TimeSource, string>> = {
  certificate: 'Birth certificate',
  hospital: 'Hospital record',
  family: 'Family recollection',
  rectified: 'Rectified',
  other: 'Other',
  unspecified: 'Not recorded',
}

export interface ClockWindow {
  from: ClockTime
  to: ClockTime
  /** -1 when `from` falls on the previous day. */
  fromDay: -1 | 0
  /** +1 when `to` falls on the next day. */
  toDay: 0 | 1
}

/** The wall-clock window `t ± minutes` (clock arithmetic on the entered time). */
export function uncertaintyWindow(t: ClockTime, minutes: number): ClockWindow {
  const base = t.hour * 3600 + t.minute * 60 + t.second
  const at = (s: number): ClockTime => {
    const x = ((s % 86400) + 86400) % 86400
    return { hour: Math.floor(x / 3600), minute: Math.floor((x % 3600) / 60), second: x % 60 }
  }
  const a = base - minutes * 60
  const b = base + minutes * 60
  return { from: at(a), to: at(b), fromDay: a < 0 ? -1 : 0, toDay: b >= 86400 ? 1 : 0 }
}

/**
 * `04:37–05:07`; `23:52 (day before)–00:22` across midnight; in the display's clock and numerals (`04:37 AM–05:07 AM`).
 * Both ends carry their seconds when either has any (`06:55:42–07:05:42` for 07:00:42 ±5 min: ends cut to the minute
 * would misstate the window by 42 s at each end); a whole-minute window reads in minutes.
 */
export function windowText(w: ClockWindow, fmt: { clock?: '24h' | '12h'; numerals?: Numerals } = {}): string {
  const showSeconds = Math.floor(w.from.second) !== 0 || Math.floor(w.to.second) !== 0
  const hm = (c: ClockTime): string => formatClock(c, { clock: fmt.clock, numerals: fmt.numerals, showSeconds })
  return `${hm(w.from)}${w.fromDay < 0 ? ' (day before)' : ''}–${hm(w.to)}${w.toDay > 0 ? ' (next day)' : ''}`
}

// ---------------------------------------------------------------------------------------------------
// Compatibility with the pre-I2 form (views/BirthForm.tsx)
// ---------------------------------------------------------------------------------------------------

/** A UTC offset field's value in minutes, or null (see `parseOffsetText`). */
export function parseOffset(s: string): number | null {
  return valueOf(parseOffsetText(s))
}

/**
 * LMT of a longitude, lon × 4 minutes (astro-core §4.4). Kept only for the pre-I2 form: D35 requires every offset the
 * intake shows to come from `resolveTime`, which I2 uses instead.
 */
export function lmtOffsetMinutes(lon: number): number {
  return lon * 4
}
