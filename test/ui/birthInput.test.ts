/**
 * The intake field model (src/renderer/src/model/birthInput.ts; plan I1, plan-fixes E3 items 2–4, plan-redesign §3.10,
 * astro-core §4.1, unknown-time UT-1, astro-core §4.1.1): building a ChartInput from text in any accepted form, the
 * time-unknown / accuracy / source / iṣṭakāla fields, carrying an edited chart's hidden state, and the offset-choice
 * rule: a saved choice is reused only when it names a candidate and nothing that decides the offset changed (kept vs
 * dropped), and a resolved choice is frozen into the saved input.
 */
import { describe, expect, it } from 'vitest'
import type { ChartInput, Place, TimeResolution } from '@shared/types'
import {
  EMPTY_FIELDS,
  NAME_MAX,
  NOTES_MAX,
  TIME_SOURCE_LABELS,
  UNCERTAINTY_OPTIONS,
  addTags,
  applyCoordinates,
  applyPlace,
  buildInput,
  dateZoneKey,
  elevationFieldText,
  fieldsDiffer,
  fieldsFromInput,
  formatOffsetInput,
  freezeOffsetChoice,
  identityChangeText,
  identityChanges,
  isBlankDraft,
  lmtOffsetMinutes,
  newFields,
  normalizeTags,
  numberText,
  parseOffset,
  readFields,
  reusableOffsetChoice,
  savedChoiceIndex,
  timeBasisKey,
  uncertaintyChoices,
  uncertaintyOf,
  uncertaintyWindow,
  windowText,
  withUncertainty,
  type BirthFields,
} from '../../src/renderer/src/model/birthInput'
import { accuracyText } from '../../src/renderer/src/model/format'
import { uncertaintyText } from '../../src/renderer/src/model/intakeView'

const CHENNAI: Place = { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'Tamil Nadu', geonameId: 1264527 }

/** A filled form for Chennai, 15 March 1980 06:45 (the e2e chart), every field typed in a non-canonical form. */
const FILLED: BirthFields = {
  ...applyPlace(newFields('zone'), CHENNAI),
  name: '  Ananya Rao ',
  date: '15 Mar 1980',
  time: '6:45 am',
}

function built(f: BirthFields, opts: Parameters<typeof buildInput>[1] = {}): ChartInput {
  const r = buildInput(f, opts)
  if (!r.input) throw new Error(`expected an input, got errors ${JSON.stringify(r.errors)}`)
  return r.input
}

/** A TimeResolution with the given candidate offsets (minutes), unresolved unless `chosen` is given. */
function resolution(offsets: number[], chosen: number | null = null): TimeResolution {
  return {
    status: chosen !== null ? 'ok' : offsets.length > 1 ? 'ambiguous' : 'ok',
    jdUt: chosen !== null || offsets.length === 1 ? 2459525.75 : null,
    jdTt: null,
    utcIso: null,
    offsetMinutes: chosen ?? (offsets.length === 1 ? (offsets[0] as number) : null),
    offsetSource: chosen !== null ? 'iana-choice' : 'iana',
    deltaTSeconds: null,
    candidates: offsets.map((o, i) => ({ offsetMinutes: o, utcIso: '', jdUt: 2459525.7 + i * 0.04, jdTt: 0 })),
    gap: null,
    zone: 'America/New_York',
    lmtEra: false,
    tzdataVersion: '2026a',
    jdConversion: 'utcToJd',
    historicalAlternatives: [],
    warnings: [],
  }
}

describe('new form and building an input', () => {
  it('starts with a blank time and no constant offset prefill (plan E3 item 4, plan-redesign §3.10)', () => {
    expect(EMPTY_FIELDS.time).toBe('')
    expect(EMPTY_FIELDS.fixedOffset).toBe('')
    expect(EMPTY_FIELDS.timeKnown).toBe(true)
    const f = newFields('lmt')
    expect(f.timeMode).toBe('lmt')
    f.tags.push('x')
    expect(EMPTY_FIELDS.tags).toEqual([])
  })

  it('reports what each required field needs', () => {
    const r = buildInput(newFields('zone'))
    expect(r.input).toBeNull()
    expect(r.errors).toEqual({
      date: 'Enter the birth date.',
      time: 'Enter the birth time, or mark it unknown.',
      lat: 'Enter the latitude, or pick a place.',
      lon: 'Enter the longitude, or pick a place.',
      tz: 'Enter the time zone, or pick a place.',
    })
    expect(r.readings.date).toEqual({ kind: 'empty' })
  })

  it('reads every field in any accepted form', () => {
    const i = built(FILLED)
    expect(i).toEqual({
      name: 'Ananya Rao',
      dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 },
      place: CHENNAI,
      timeMode: 'zone',
      offsetChoice: null,
    })
    const dms = built({ ...FILLED, lat: '13°05′16″N', lon: '80 16 42 E', placeName: '', picked: null, elevation: '6 m' })
    expect(dms.place.lat).toBeCloseTo(13 + 5 / 60 + 16 / 3600, 12)
    expect(dms.place.lon).toBeCloseTo(80 + 16 / 60 + 42 / 3600, 12)
    expect(dms.place.elevation).toBe(6)
    // No place name: the coordinates, truncated (never rounded).
    expect(dms.place.name).toBe('13°05′16″N 80°16′42″E')
    expect(dms.place.countryCode).toBeUndefined()
  })

  it('reads slashed dates by display.format.dateOrder', () => {
    expect(built({ ...FILLED, date: '03/04/1980' }).dateTime.month).toBe(4)
    expect(built({ ...FILLED, date: '03/04/1980' }, { dateOrder: 'mdy' }).dateTime.month).toBe(3)
    expect(readFields({ ...FILLED, date: '03/04/1980' }, 'mdy').date).toMatchObject({ kind: 'ok', value: { basis: 'setting' } })
  })

  it('a field that does not read keeps the input from being built, with its sentence', () => {
    const r = buildInput({ ...FILLED, time: '06:45:00.5', lat: '13 N 5', elevation: '20 ft', tz: '+05:30' })
    expect(r.input).toBeNull()
    expect(r.errors).toEqual({
      time: 'Seconds must be whole (0–59).',
      lat: 'Write degrees like 13.0878 or 13°05′16″.',
      elevation: 'Elevation is in metres: 20 ft is 6.0 m.',
      tz: '‘+05:30’ is an offset, not a time zone: choose Fixed offset, or enter a zone such as Asia/Kolkata.',
    })
  })

  // A blank elevation is not known: null, which the engine reads as 0 m (astro-core §5.1 step 5) and the sheet says as
  // `elevation unknown`. It was stored as 0, which every reader then showed as a measured `0 m` (QA W2A: Tromsø).
  it('a blank elevation is not known (null), a typed 0 is sea level; a blank name is “Untitled chart”', () => {
    const i = built({ ...FILLED, elevation: '', name: '   ' })
    expect(i.place.elevation).toBeNull()
    expect(i.name).toBe('Untitled chart')
    expect(built({ ...FILLED, elevation: '0' }).place.elevation).toBe(0)
    expect(buildInput({ ...FILLED, elevation: '20 ft' }).errors.elevation).toBe('Elevation is in metres: 20 ft is 6.0 m.')
  })

  it('a gazetteer place with no elevation leaves the field blank, and reads back as not known', () => {
    const TROMSO: Place = { name: 'Tromsø', lat: 69.6489, lon: 18.95508, elevation: null, tz: 'Europe/Oslo', countryCode: 'NO' }
    const f = applyPlace(newFields('zone'), TROMSO)
    expect(f.elevation).toBe('')
    expect(elevationFieldText(null)).toBe('')
    expect(elevationFieldText(14)).toBe('14')
    expect(elevationFieldText(0)).toBe('0')
    const i = built({ ...f, date: '2024-06-01', time: '12:00' })
    expect(i.place.elevation).toBeNull()
    // and an edit of such a chart opens it the same way: blank, unchanged on save
    const back = fieldsFromInput(i)
    expect(back.elevation).toBe('')
    expect(built(back).place.elevation).toBeNull()
    expect(identityChanges(i, built(back))).toEqual([])
  })

  it('enforces the IPC text limits', () => {
    expect(buildInput({ ...FILLED, name: 'x'.repeat(NAME_MAX + 1) }).errors.name).toBe('Names are limited to 200 characters.')
    expect(buildInput({ ...FILLED, name: 'x'.repeat(NAME_MAX) }).errors.name).toBeUndefined()
    expect(buildInput({ ...FILLED, placeName: 'p'.repeat(301) }).errors.placeName).toBe('Place names are limited to 300 characters.')
    expect(buildInput({ ...FILLED, notes: 'n'.repeat(NOTES_MAX + 1) }).errors.notes).toBe('Notes are limited to 20,000 characters.')
    expect(buildInput({ ...FILLED, tags: Array.from({ length: 51 }, (_, k) => `t${k}`) }).errors.tags).toBe('A chart can carry up to 50 tags.')
    expect(buildInput({ ...FILLED, tags: ['t'.repeat(65)] }).errors.tags).toBe('Tags are limited to 64 characters.')
  })

  it('notes are trimmed and tags normalised; empty ones are left out', () => {
    const i = built({ ...FILLED, notes: '  first consult \n', tags: [' client ', 'Client', '', 'family  tree'] })
    expect(i.notes).toBe('first consult')
    expect(i.tags).toEqual(['client', 'family tree'])
    const j = built({ ...FILLED, notes: '   ', tags: ['  '] })
    expect('notes' in j).toBe(false)
    expect('tags' in j).toBe(false)
    expect(normalizeTags(['a', ' A ', 'b'])).toEqual(['a', 'b'])
    expect(addTags(['client'], 'family, Client; vip')).toEqual(['client', 'family', 'vip'])
  })

  it('requires the zone in every time mode (never a substituted UTC)', () => {
    expect(buildInput({ ...FILLED, timeMode: 'lmt', tz: '' }).errors.tz).toBe('Enter the time zone, or pick a place.')
    expect(buildInput({ ...FILLED, timeMode: 'fixedOffset', fixedOffset: '+05:30', tz: '' }).errors.tz).toBe('Enter the time zone, or pick a place.')
  })
})

describe('time modes, unknown time, accuracy and source', () => {
  it('fixed offset carries the offset (and only in that mode)', () => {
    const i = built({ ...FILLED, timeMode: 'fixedOffset', fixedOffset: '+04:51' })
    expect(i.fixedOffsetMinutes).toBe(291)
    expect(buildInput({ ...FILLED, timeMode: 'fixedOffset' }).errors.fixedOffset).toBe('Enter the UTC offset, e.g. +05:30.')
    expect(buildInput({ ...FILLED, timeMode: 'fixedOffset', fixedOffset: '5:3' }).errors.fixedOffset).toBe('Write minutes with two digits, e.g. +05:30.')
    expect('fixedOffsetMinutes' in built({ ...FILLED, timeMode: 'lmt', fixedOffset: '+04:51' })).toBe(false)
  })

  it('an unknown time stores 12:00:00 and timeKnown false; the time field is not read (unknown-time UT-1)', () => {
    const f = withUncertainty({ ...FILLED, time: 'garbage' }, 'unknown')
    const i = built({ ...f, timeAccuracyMin: 15 })
    expect(i.timeKnown).toBe(false)
    expect(i.dateTime).toEqual({ year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 })
    expect('timeAccuracyMin' in i).toBe(false)
  })

  it('accuracy and source are recorded when chosen', () => {
    const i = built({ ...withUncertainty(FILLED, '15'), timeSource: 'hospital' })
    expect(i.timeAccuracyMin).toBe(15)
    expect(i.timeSource).toBe('hospital')
    expect(built(withUncertainty(FILLED, 'exact')).timeAccuracyMin).toBe(0)
    expect('timeAccuracyMin' in built(withUncertainty(FILLED, null))).toBe(false)
    expect('timeKnown' in built(FILLED)).toBe(false)
  })

  it('iṣṭakāla: the date is the Vedic day, ghaṭīs and vighaṭīs are the instant (astro-core §4.1.1)', () => {
    const f: BirthFields = { ...FILLED, timeMode: 'ishtakala', date: '27 May 1961', time: '', ghati: '52', vighati: '11.25' }
    const i = built(f)
    expect(i.ishtakala).toEqual({ vedicDayDate: { year: 1961, month: 5, day: 27 }, ghati: 52, vighati: 11.25 })
    expect(i.timeMode).toBe('ishtakala')
    expect(i.dateTime).toEqual({ year: 1961, month: 5, day: 27, hour: 12, minute: 0, second: 0 })
    expect(built({ ...f, vighati: '' }).ishtakala?.vighati).toBe(0)
    expect(buildInput({ ...f, ghati: '' }).errors.ghati).toBe('Enter the ghaṭīs since sunrise.')
    expect(buildInput({ ...f, vighati: '60' }).errors.vighati).toBe('60 vighaṭīs make 1 ghaṭī: add it to the ghaṭīs.')
    expect(buildInput({ ...f, date: '' }).errors.date).toBe('Enter the date of the sunrise that begins the Vedic day.')
    expect(buildInput({ ...f, timeKnown: false }).errors.time).toBe('An iṣṭakāla is a known birth time: choose a clock time mode to mark the time unknown.')
  })

  it('the uncertainty control (DESIGN §5; no “window”: ChartInput has no window field)', () => {
    // U in whole minutes written `min`, as the sheet's window, strip and banners write it (astro-core §1.4.8 `U`); it was
    // `±5m`, beside the preview's Daśā balance whose `m` is months (QA W2A). Ruling W11 (one source): the minutes labels
    // are model/format's accuracyText, the chip's and the header's text, its figure and unit bound by U+00A0 (they were
    // typed literals with an ordinary space).
    expect(UNCERTAINTY_OPTIONS.map((o) => o.label)).toEqual(['exact', '±5\u00a0min', '±15\u00a0min', '±30\u00a0min', '±60\u00a0min', 'unknown'])
    for (const o of UNCERTAINTY_OPTIONS.slice(1, -1)) expect(o.label).toBe(accuracyText({ timeAccuracyMin: Number(o.value) as 5 | 15 | 30 | 60 }))
    for (const o of UNCERTAINTY_OPTIONS) expect(uncertaintyOf(withUncertainty(FILLED, o.value))).toBe(o.value)
    expect(uncertaintyOf(withUncertainty(FILLED, null))).toBeNull()
    expect(withUncertainty(withUncertainty(FILLED, 'unknown'), '30')).toMatchObject({ timeKnown: true, timeAccuracyMin: 30 })
    expect(Object.keys(TIME_SOURCE_LABELS).sort()).toEqual(['certificate', 'family', 'hospital', 'other', 'rectified', 'unspecified'])
    expect(TIME_SOURCE_LABELS.hospital).toBe('Hospital record')
  })

  it('the uncertainty control in the display’s numerals, as the Sensitivity head beside it (W11; display §4.4)', () => {
    // QA (W2A residue): under Devanagari numerals the chips read a Latin `±15 min` beside the head's `±१५ min window` and
    // the sentence's `Within ±१५ min`; the chart header's chip and Home's rows convert the same accuracyText. The digits
    // change, the unit stays Latin and bound to its figure by U+00A0.
    const deva = uncertaintyChoices({ ishtakala: false, numerals: 'devanagari', settingsDefault: null })
    expect(deva.map((o) => o.label)).toEqual(['exact', '±५\u00a0min', '±१५\u00a0min', '±३०\u00a0min', '±६०\u00a0min', 'unknown'])
    for (const o of deva.slice(1, -1)) {
      // the chip's figure is the head's (`±१५ min window`) and the sentence's (`Within ±१५ min`), one formatter
      expect(o.label).toBe(uncertaintyText(Number(o.value) * 60, 'devanagari'))
      expect(o.title).toBe(`Known to within ${o.label.slice(1)}`)
    }
    expect(deva.find((o) => o.value === '15')?.title).toBe('Known to within १५\u00a0min')
    expect(deva.every((o) => !/[0-9]/.test(o.label + o.title))).toBe(true)
    // Latin numerals: the options as they are, accuracyText's
    const latin = uncertaintyChoices({ ishtakala: false, numerals: 'latin', settingsDefault: null })
    expect(latin.map((o) => o.label)).toEqual(UNCERTAINTY_OPTIONS.map((o) => o.label))
    expect(latin.map((o) => o.title)).toEqual([
      'The time is exact to the second',
      'Known to within 5\u00a0min',
      'Known to within 15\u00a0min',
      'Known to within 30\u00a0min',
      'Known to within 60\u00a0min',
      'The birth time is not known',
    ])
    // The iṣṭakāla row (a known time: no `unknown`) writes the same chips; the Settings default's segment says so.
    const ik = uncertaintyChoices({ ishtakala: true, numerals: 'devanagari', settingsDefault: '5' })
    expect(ik.map((o) => o.value)).toEqual(['exact', '5', '15', '30', '60'])
    expect(ik.map((o) => o.label)).toEqual(deva.slice(0, -1).map((o) => o.label))
    expect(ik.find((o) => o.value === '5')?.title).toBe('Known to within ५\u00a0min (the default from Settings)')
    expect(ik.filter((o) => o.title.endsWith('(the default from Settings)')).map((o) => o.value)).toEqual(['5'])
  })

  it('the uncertainty window (DESIGN echo “window 04:37–05:07”)', () => {
    expect(windowText(uncertaintyWindow({ hour: 4, minute: 52, second: 0 }, 15))).toBe('04:37–05:07')
    // A time with seconds keeps them at both ends: the window of 04:52:30 ±5 min is 04:47:30–04:57:30, and the former
    // `04:47–04:57` misstated both ends by 30 s (QA: 07:00:42 ±5 min read `06:55–07:05`).
    expect(windowText(uncertaintyWindow({ hour: 4, minute: 52, second: 30 }, 5))).toBe('04:47:30–04:57:30')
    expect(windowText(uncertaintyWindow({ hour: 7, minute: 0, second: 42.6 }, 5))).toBe('06:55:42–07:05:42')
    // A window of a minute and a half around a whole minute reads to the second at both ends.
    expect(windowText(uncertaintyWindow({ hour: 4, minute: 52, second: 0 }, 1.5))).toBe('04:50:30–04:53:30')
    expect(windowText(uncertaintyWindow({ hour: 23, minute: 50, second: 0 }, 15))).toBe('23:35–00:05 (next day)')
    expect(windowText(uncertaintyWindow({ hour: 0, minute: 5, second: 0 }, 15))).toBe('23:50 (day before)–00:20')
    // The display's clock and numerals (display.format.clock, .numerals).
    expect(windowText(uncertaintyWindow({ hour: 4, minute: 52, second: 0 }, 15), { clock: '12h' })).toBe('04:37 AM–05:07 AM')
    expect(windowText(uncertaintyWindow({ hour: 11, minute: 52, second: 0 }, 15), { clock: '12h' })).toBe('11:37 AM–12:07 PM')
    expect(windowText(uncertaintyWindow({ hour: 4, minute: 52, second: 0 }, 15), { numerals: 'devanagari' })).toBe('०४:३७–०५:०७')
    expect(uncertaintyWindow({ hour: 0, minute: 0, second: 0 }, 60)).toEqual({
      from: { hour: 23, minute: 0, second: 0 },
      to: { hour: 1, minute: 0, second: 0 },
      fromDay: -1,
      toDay: 0,
    })
  })
})

describe('places', () => {
  it('a picked place fills the fields; its alias is not stored', () => {
    const f = applyPlace(newFields('zone'), { ...CHENNAI, name: 'Chennai', matchedAlias: 'Madras' })
    expect(f).toMatchObject({ placeName: 'Chennai', lat: '13.08784', lon: '80.27847', elevation: '14', tz: 'Asia/Kolkata' })
    const i = built({ ...f, date: '1980-03-15', time: '06:45' })
    expect(i.place).toEqual(CHENNAI)
    expect('matchedAlias' in i.place).toBe(false)
  })

  it('carries the gazetteer metadata only while the coordinates stay within 25 km of the picked place', () => {
    const near = built(applyCoordinates(FILLED, 13.2, 80.3)) // ~12.6 km
    expect(near.place).toMatchObject({ countryCode: 'IN', admin1: 'Tamil Nadu', geonameId: 1264527 })
    const moved = built(applyCoordinates(FILLED, 28.6139, 77.209)) // New Delhi: the picked place no longer describes them
    expect(moved.place.name).toBe('Chennai')
    expect(moved.place.countryCode).toBeUndefined()
    expect(moved.place.admin1).toBeUndefined()
    expect(moved.place.geonameId).toBeUndefined()
    expect(applyCoordinates(FILLED, 28.6139, 77.209).picked).toBe(CHENNAI)
  })
})

describe('editing a saved chart', () => {
  const SAVED: ChartInput = {
    name: 'Fold',
    dateTime: { year: 2021, month: 11, day: 7, hour: 1, minute: 30, second: 0 },
    place: { name: 'New York', lat: 40.71427, lon: -74.00597, elevation: 57, tz: 'America/New_York', countryCode: 'US', admin1: 'New York', geonameId: 5128581 },
    timeMode: 'zone',
    offsetChoice: { offsetMinutes: -300 },
    timeAccuracyMin: 5,
    timeSource: 'certificate',
    notes: 'second of two 01:30s',
    tags: ['client'],
  }
  /** The two readings of 01:30 on 2021-11-07 in New York: EDT (earlier instant) and EST. */
  const FOLD = resolution([-240, -300])

  it('round-trips: fields of a saved input build the same input (offsetChoice is resolved again, never sent)', () => {
    const f = fieldsFromInput(SAVED, 'birthplaceLongitude')
    expect(f.time).toBe('01:30:00')
    expect(f.date).toBe('2021-11-07')
    expect(f.picked).toEqual(SAVED.place)
    expect(built(f)).toEqual({ ...SAVED, offsetChoice: null })
  })

  it('offsetChoice kept: nothing time-related changed (a rename), the saved choice names a candidate', () => {
    const f = { ...fieldsFromInput(SAVED, 'birthplaceLongitude'), name: 'Fold (renamed)', notes: 'edited' }
    const i = built(f)
    expect(reusableOffsetChoice(f, i, 'birthplaceLongitude', FOLD)).toEqual({ offsetMinutes: -300 })
    expect(savedChoiceIndex(f, i, FOLD)).toBe(1)
    // Display forms of the same values are the same basis.
    const g = { ...f, time: '1:30 am', date: '7 Nov 2021', lat: '40.71427', lon: '-74.00597' }
    expect(reusableOffsetChoice(g, built(g), 'birthplaceLongitude', FOLD)).toEqual({ offsetMinutes: -300 })
  })

  it('offsetChoice dropped: date, time, zone, coordinates, mode or lmtPolicy changed, or no candidate matches', () => {
    const f = fieldsFromInput(SAVED, 'birthplaceLongitude')
    const drop = (g: BirthFields, policy: 'birthplaceLongitude' | 'zoneLmt' = 'birthplaceLongitude', res = FOLD): void => {
      expect(reusableOffsetChoice(g, built(g), policy, res)).toBeNull()
    }
    drop({ ...f, date: '2022-11-06' }) // another fold with the same two offsets: the user never chose for it
    drop({ ...f, time: '01:45' })
    drop({ ...f, tz: 'America/Toronto' })
    drop({ ...f, lon: '-74.1' })
    drop({ ...f, lat: '40.8' })
    drop(f, 'zoneLmt')
    drop(f, 'birthplaceLongitude', resolution([-180, -240]))
    drop({ ...f, timeMode: 'lmt' })
    drop(withUncertainty(f, 'unknown'))
    drop(fieldsFromInput(SAVED)) // the policy it was resolved under is unknown
    drop({ ...f, carried: null })
    drop({ ...fieldsFromInput({ ...SAVED, offsetChoice: null }, 'birthplaceLongitude') })
    // The dialog still labels the saved choice when the time or the coordinates changed on the same date and zone:
    // it is still the user's word on that clock change.
    for (const g of [{ ...f, time: '01:45' }, { ...f, lon: '-74.1' }]) expect(savedChoiceIndex(g, built(g), FOLD)).toBe(1)
    // It never labels a choice made for another date or zone, even where the two offsets agree: the reading chosen for
    // the fold of 2021-11-07 says nothing about 2022-11-06 (the dialog used to mark it 'saved choice' there; item 16).
    for (const g of [{ ...f, date: '2022-11-06' }, { ...f, date: '2021-03-14', time: '02:30' }, { ...f, tz: 'America/Toronto' }]) {
      expect(savedChoiceIndex(g, built(g), FOLD)).toBe(-1)
    }
    expect(savedChoiceIndex(f, built(f), resolution([-180, -240]))).toBe(-1)
    const fresh = newFields('zone')
    expect(savedChoiceIndex(fresh, SAVED, FOLD)).toBe(-1)
  })

  it('freezes a resolved choice into the saved input, and only then', () => {
    const i = built(fieldsFromInput(SAVED, 'birthplaceLongitude'))
    expect(freezeOffsetChoice(i, resolution([-240, -300], -240)).offsetChoice).toEqual({ offsetMinutes: -240 })
    expect(freezeOffsetChoice({ ...i, offsetChoice: { offsetMinutes: -300 } }, resolution([-300])).offsetChoice).toBeNull()
    expect(freezeOffsetChoice(i, resolution([-240, -300])).offsetChoice).toBeNull() // unresolved
    expect(freezeOffsetChoice({ ...i, timeMode: 'fixedOffset', fixedOffsetMinutes: -300 }, resolution([-240, -300], -300)).offsetChoice).toBeNull()
    expect(freezeOffsetChoice({ ...i, timeKnown: false }, resolution([-240, -300], -300)).offsetChoice).toBeNull()
  })

  it('keeps a pinned resolution only while nothing time-related changed and the policy is known', () => {
    const pin = { offsetMinutes: -300, offsetSource: 'iana-choice' as const, tzdataVersion: '2025b' }
    const f = fieldsFromInput({ ...SAVED, pinnedResolution: pin }, 'birthplaceLongitude')
    expect(built({ ...f, name: 'renamed' }, { lmtPolicy: 'birthplaceLongitude' }).pinnedResolution).toEqual(pin)
    expect(built(f).pinnedResolution).toBeUndefined()
    expect(built(f, { lmtPolicy: 'zoneLmt' }).pinnedResolution).toBeUndefined()
    expect(built({ ...f, time: '01:31' }, { lmtPolicy: 'birthplaceLongitude' }).pinnedResolution).toBeUndefined()
    expect(built({ ...f, timeMode: 'lmt' }, { lmtPolicy: 'birthplaceLongitude' }).pinnedResolution).toBeUndefined()
  })

  it('keeps the exact fixed offset while its text is unchanged', () => {
    const lmt = 321.11388 // 4 × 80.27847 (a birthplace mean time), not a whole second
    const input: ChartInput = { ...SAVED, timeMode: 'fixedOffset', fixedOffsetMinutes: lmt, offsetChoice: null }
    const f = fieldsFromInput(input)
    expect(f.fixedOffset).toBe('+05:21:07')
    expect(built(f).fixedOffsetMinutes).toBe(lmt)
    expect(built({ ...f, fixedOffset: ' +05:21:07 ' }).fixedOffsetMinutes).toBe(lmt)
    expect(built({ ...f, fixedOffset: '+05:30' }).fixedOffsetMinutes).toBe(330)
  })

  it('opens unknown-time and iṣṭakāla charts without offering a clock time', () => {
    const u = fieldsFromInput({ ...SAVED, timeKnown: false, dateTime: { ...SAVED.dateTime, hour: 12, minute: 0 } })
    expect(u).toMatchObject({ time: '', timeKnown: false })
    expect(built(u).timeKnown).toBe(false)
    // The echo of a pre-dawn iṣṭakāla is on the next civil date; the form shows the Vedic day and the count.
    const ik: ChartInput = {
      ...SAVED,
      timeMode: 'ishtakala',
      dateTime: { year: 1961, month: 5, day: 28, hour: 3, minute: 11, second: 48 },
      ishtakala: { vedicDayDate: { year: 1961, month: 5, day: 27 }, ghati: 52, vighati: 11.25 },
      offsetChoice: null,
    }
    const k = fieldsFromInput(ik)
    expect(k).toMatchObject({ date: '1961-05-27', time: '', ghati: '52', vighati: '11.25', timeMode: 'ishtakala' })
    expect(built(k).ishtakala).toEqual(ik.ishtakala)
  })

  it('names the identity facets that changed (Replace / Save as new, plan E3 item 1)', () => {
    const f = fieldsFromInput(SAVED, 'birthplaceLongitude')
    const before = built(f)
    const facets = (g: BirthFields): string[] => identityChanges(before, built(g))
    expect(facets({ ...f, notes: 'other', tags: [], timeSource: 'family' })).toEqual([])
    expect(facets({ ...f, name: ' Fold ' })).toEqual([])
    expect(facets({ ...f, name: 'Other' })).toEqual(['name'])
    expect(facets({ ...f, date: '2021-11-08' })).toEqual(['date'])
    expect(facets({ ...f, time: '01:31' })).toEqual(['time'])
    expect(facets(withUncertainty(f, 'unknown'))).toEqual(['time'])
    expect(facets({ ...f, lat: '40.8' })).toEqual(['place'])
    expect(facets({ ...f, placeName: 'Manhattan' })).toEqual(['place'])
    expect(facets({ ...f, elevation: '10' })).toEqual(['place'])
    expect(facets({ ...f, tz: 'America/Toronto' })).toEqual(['zone'])
    expect(facets({ ...f, timeMode: 'lmt' })).toEqual(['timeMode'])
    const fixed = { ...f, timeMode: 'fixedOffset' as const, fixedOffset: '-05:00' }
    expect(identityChanges(built(fixed), built({ ...fixed, fixedOffset: '-04:00' }))).toEqual(['timeMode'])
    const ik = { ...f, timeMode: 'ishtakala' as const, ghati: '10', vighati: '0' }
    expect(identityChanges(built(ik), built({ ...ik, vighati: '30' }))).toEqual(['time'])
    expect(identityChanges(built(ik), built({ ...ik, date: '2021-11-06' }))).toEqual(['date'])
    // An iṣṭakāla input that lost its count (never valid for the engine) still reads as a changed time.
    const { ishtakala: _lost, ...noCount } = built(ik)
    expect(identityChanges(built(ik), noCount)).toEqual(['time'])
    expect(facets({ ...f, name: 'X', date: '2021-11-08', lat: '41' })).toEqual(['name', 'date', 'place'])
    expect(identityChangeText(['name'])).toBe('The name changed.')
    expect(identityChangeText(['name', 'date'])).toBe('The name and birth date changed.')
    expect(identityChangeText(['name', 'date', 'place', 'zone'])).toBe('The name, birth date, place and time zone changed.')
    expect(identityChangeText([])).toBe('')
  })

  it('dirty state follows the visible fields only', () => {
    const f = fieldsFromInput(SAVED, 'birthplaceLongitude')
    expect(fieldsDiffer(f, { ...f, carried: null, picked: null })).toBe(false)
    expect(fieldsDiffer(f, { ...f, tags: ['client', 'vip'] })).toBe(true)
    expect(fieldsDiffer(f, withUncertainty(f, '15'))).toBe(true)
    expect(isBlankDraft(newFields('lmt'))).toBe(true)
    expect(isBlankDraft({ ...newFields('zone'), name: 'A' })).toBe(false)
    expect(isBlankDraft(withUncertainty(newFields('zone'), 'unknown'))).toBe(false)
    expect(isBlankDraft(f)).toBe(false)
  })

  it('the time basis covers exactly what decides the offset', () => {
    const i = built(fieldsFromInput(SAVED))
    const k = timeBasisKey(i, 'birthplaceLongitude')
    expect(timeBasisKey({ ...i, name: 'x', notes: 'y', timeSource: 'family', place: { ...i.place, elevation: 1, name: 'z' } }, 'birthplaceLongitude')).toBe(k)
    expect(timeBasisKey({ ...i, fixedOffsetMinutes: 1 }, 'birthplaceLongitude')).toBe(k) // not read in zone mode
    expect(timeBasisKey(i, 'zoneLmt')).not.toBe(k)
    expect(timeBasisKey({ ...i, timeKnown: false }, 'birthplaceLongitude')).not.toBe(k)
    // The fixed offset counts in fixedOffset mode, the iṣṭakāla count in ishtakala mode.
    const fixed = { ...i, timeMode: 'fixedOffset' as const }
    const keys = [undefined, -300, -240].map((m) => timeBasisKey(m === undefined ? fixed : { ...fixed, fixedOffsetMinutes: m }, 'birthplaceLongitude'))
    expect(new Set(keys).size).toBe(3)
    const ik = { ...i, timeMode: 'ishtakala' as const }
    const ikKeys = [undefined, 10, 11].map((g) =>
      timeBasisKey(g === undefined ? ik : { ...ik, ishtakala: { vedicDayDate: { year: 2021, month: 11, day: 7 }, ghati: g, vighati: 0 } }, 'birthplaceLongitude'),
    )
    expect(new Set(ikKeys).size).toBe(3)
  })

  it('writes stored coordinates as text that reads back exactly (never with an exponent)', () => {
    expect(numberText(1e-7)).toBe('0.0000001')
    expect(numberText(-1.5e-7)).toBe('-0.00000015')
    expect(numberText(1.2345678901234566e-9)).toBe('0.0000000012345678901234566')
    expect(numberText(-74.00597)).toBe('-74.00597')
    expect(numberText(0)).toBe('0')
    const tiny: ChartInput = { ...SAVED, place: { ...SAVED.place, lat: -1.5e-7, lon: 1e-7 }, offsetChoice: null }
    const f = fieldsFromInput(tiny)
    expect([f.lat, f.lon]).toEqual(['-0.00000015', '0.0000001'])
    expect(built(f).place).toMatchObject({ lat: -1.5e-7, lon: 1e-7 })
    expect(applyCoordinates(f, 2e-7, -3e-7)).toMatchObject({ lat: '0.0000002', lon: '-0.0000003' })
    expect(applyPlace(f, tiny.place)).toMatchObject({ lat: '-0.00000015', lon: '0.0000001' })
    // The iṣṭakāla count too: a saved vighaṭī of 1e-7 reopens as the decimal, and reads back to the same count.
    const ik: ChartInput = { ...tiny, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 1961, month: 5, day: 27 }, ghati: 52, vighati: 1e-7 } }
    const k = fieldsFromInput(ik)
    expect([k.ghati, k.vighati]).toEqual(['52', '0.0000001'])
    expect(built(k).ishtakala).toEqual(ik.ishtakala)
  })

  it('opens a chart saved without the optional fields', () => {
    const bare: ChartInput = { name: 'Bare', dateTime: SAVED.dateTime, place: { name: 'X', lat: 1, lon: 2, elevation: 0, tz: 'UTC' }, timeMode: 'zone', offsetChoice: null }
    expect(fieldsFromInput(bare)).toMatchObject({ timeAccuracyMin: null, timeSource: null, notes: '', tags: [], fixedOffset: '', ghati: '', vighati: '' })
    expect(fieldsFromInput(bare).carried).toEqual({ offsetChoice: null, pinnedResolution: null, basis: null, fixedOffset: null, dateZone: dateZoneKey(bare) })
    expect(dateZoneKey(bare)).toBe(JSON.stringify([`${SAVED.dateTime.year}-${String(SAVED.dateTime.month).padStart(2, '0')}-${String(SAVED.dateTime.day).padStart(2, '0')}`, 'UTC']))
  })
})

describe('pre-I2 form helpers', () => {
  it('parseOffset, formatOffsetInput, lmtOffsetMinutes', () => {
    expect(parseOffset('+05:30')).toBe(330)
    expect(parseOffset('5:3')).toBeNull()
    expect(parseOffset('')).toBeNull()
    expect(formatOffsetInput(-210)).toBe('-03:30')
    expect(lmtOffsetMinutes(80.27847)).toBeCloseTo(321.11388, 9)
  })
})
