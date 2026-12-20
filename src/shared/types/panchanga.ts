/**
 * Panchanga (panchanga.md, astro-core §6): birth and day panchanga, the day periods of plan E6b, and the `panchanga`
 * settings unit. Unit file: types/panchanga (W1 owner E6a; the periods contract is used by E6b).
 */
import type { JdUt, Pada, PlanetId, SevenPlanetId, SignIndex, WeekdayIndex } from './core'
import type { TaraInfo } from './jaimini'
import type { Place } from './place'
import type { AyanamsaMode, SunriseDefinition } from './positions'
import type { ChartWarning } from './warnings'

/** panchanga §2.1 — keys under `panchanga.` (sunrise/ayanamsa are shared astro-core keys). */
export interface PanchangaSettings {
  /** DEFAULT 'shakuniChatushpadaNaga' (panchanga §6). */
  karana: { fixedOrder: 'shakuniChatushpadaNaga' | 'suryaSiddhanta' }
  /** DEFAULT 'both' (panchanga §12). */
  masa: { display: 'both' | 'amanta' | 'purnimanta' }
  /** DEFAULT true (panchanga §13.1). */
  year: { startsAtAdhikaChaitra: boolean }
  /** DEFAULT 'jovianAtMeshaSankranti' (panchanga §13.4). */
  samvatsara: { north: 'jovianAtMeshaSankranti' | 'fixedOffset' }
  /** DEFAULT 'lunar' (panchanga §14.2). */
  ritu: { system: 'lunar' | 'solarSidereal' | 'solarTropical' }
  /** DEFAULT 'sidereal' (panchanga §14.1). */
  ayana: { system: 'sidereal' | 'tropical' }
  /** DEFAULT 'unequal' (panchanga §15.4). */
  hora: { system: 'unequal' | 'equal60' }
  /** DEFAULT 'none' (panchanga §15.3). */
  abhijit: { wednesday: 'none' | 'show' }
  /** DEFAULT true (panchanga §15.5). */
  choghadiya: { enabled: boolean }
  /** DEFAULT 60 (panchanga §9.4). */
  nearBoundarySeconds: number
  /**
   * Ayanāṃśa of the calendar basis (panchanga §2.5): māsa, year, saṃvatsara, saṃkrāntis, ṛtu and ayana, every
   * ayanāṃśa-dependent field of the day record, and the birth yoga. 'chart' = `core.ayanamsa.mode` (the behaviour of
   * settings from before this key). DEFAULT 'LAHIRI' for new settings; settings written before defaults epoch 1 get
   * 'chart' until the user adopts the change (panchanga §2.5.7, D21).
   */
  calendarAyanamsa: 'chart' | AyanamsaMode
}

/** Settings unit `panchanga`: its fragment of CalcSettings. */
export interface PanchangaSettingsUnit {
  panchanga: PanchangaSettings
}

/** Warning codes owned by the panchanga unit. */
export type PanchangaWarningCode =
  | 'PANCHANGA_NEAR_BOUNDARY' //      element transition within nearBoundarySeconds of sunrise (panchanga §9.4)
  | 'MASA_NEAR_BOUNDARY' //           saṃkrānti within 60 s of new moon (panchanga §12.2)
  | 'PANCHANGA_TOPOCENTRIC_DIFFERS' // warning: a topocentric birth limb differs from the geocentric one (panchanga §8.2)
  | 'PANCHANGA_CALENDAR_AYANAMSA' //  info: the calendar ayanamsa differs from the chart's, or is not Lahiri (panchanga §2.5.5)

/** Which ayanamsa an ayanamsa-dependent limb was computed with (panchanga §2.5.4, D5′): the chart's or the calendar's. */
export type AyanamsaBasis = 'chart' | 'calendar'

/** One occurrence of a panchanga element. Indices are 0-based (panchanga conventions). */
export interface ElementSpan {
  /** 0-based index (tithi 0..29, nakshatra 0..26, yoga 0..26, karana 0..59, rashi 0..11). */
  index: number
  start: JdUt
  end: JdUt
}

export interface TithiSpan extends ElementSpan {
  paksha: 'shukla' | 'krishna'
  /** 1..15 within the paksha. */
  numberInPaksha: number
}

export interface DayElementSpan extends ElementSpan {
  /** end >= next sunrise (panchanga §9.2). */
  pastNextSunrise: boolean
  /** start > sr0 and end <= sr1 (panchanga §9.3). */
  kshaya: boolean
}

/**
 * Karana name (panchanga §6). The name of karana k = 57/58 depends on `panchanga.karana.fixedOrder`, so the engine
 * resolves it and the UI must display this field rather than re-deriving it from the index.
 */
export type KaranaName =
  | 'Kimstughna'
  | 'Bava'
  | 'Balava'
  | 'Kaulava'
  | 'Taitila'
  | 'Gara'
  | 'Vanija'
  | 'Vishti'
  | 'Shakuni'
  | 'Chatushpada'
  | 'Naga'

export interface MasaInfo {
  /** 0 = Chaitra … 11 = Phalguna. */
  name: number
  adhika: boolean
  /**
   * Amanta only: this lunation holds two saṃkrāntis: it is the kṣaya month, and the name `name+1` (mod 12) is dropped
   * (panchanga §12.2).
   */
  kshayaFollows?: boolean
  /** New/full moon bounds of the month. */
  start?: JdUt
  end?: JdUt
}

export interface YearInfo {
  shaka: number
  vsChaitradi: number
  vsKartikadi: number
  kali: number
  /** 0..59 (panchanga §13.3) */
  samvatsaraSouth: number
  /** 0..59 per `panchanga.samvatsara.north` (panchanga §13.4) */
  samvatsaraNorth: number
  /** 0..59, Kartikadi (Gujarati) VS name = (vsKartikadi + 8) mod 60 (panchanga §13.3). */
  samvatsaraKartikadi: number
  /** Running Jovian year index at the instant (approximate, panchanga §13.4). */
  jovianRunning: number
}

export type Ritu = 'Vasanta' | 'Grishma' | 'Varsha' | 'Sharad' | 'Hemanta' | 'Shishira'

export interface SunTimes {
  /** null = circumpolar (astro-core §6.2 flag −2). */
  sunrise: JdUt | null
  sunset: JdUt | null
  nextSunrise: JdUt | null
  definition: SunriseDefinition
}

/**
 * The birth panchanga limbs from the chart's topocentric Sun and Moon (panchanga §8.2, D6). Indices as in the
 * geocentric fields (0-based; pada 1..4); each limb has the basis of its geocentric counterpart (the yoga: calendar).
 */
export interface TopocentricPanchanga {
  nakshatra: number
  pada: Pada
  moonSign: SignIndex
  /** 0..29 */
  tithi: number
  /** 0..59 */
  karana: number
  /** 0..26 */
  yoga: number
  paksha: 'shukla' | 'krishna'
}

/** Panchanga at the birth instant (panchanga §8). */
export interface BirthPanchanga {
  sun: SunTimes
  /** null when sunrise is undefined (polar). */
  vara: { index: WeekdayIndex; lord: SevenPlanetId; civilWeekday: WeekdayIndex; differsFromCivil: boolean } | null
  tithi: TithiSpan & { elapsedFraction: number }
  nakshatra: ElementSpan & { pada: Pada; lord: PlanetId; elapsedFraction: number }
  yoga: ElementSpan & { elapsedFraction: number }
  karana: ElementSpan & { name: KaranaName; elapsedFraction: number }
  moonSign: SignIndex
  sunSign: SignIndex
  paksha: 'shukla' | 'krishna'
  masa: { amanta: MasaInfo; purnimanta: MasaInfo }
  year: YearInfo
  ayana: 'uttarayana' | 'dakshinayana'
  ritu: Ritu
  /** Day/night/twilight class of the birth (used by ashtottari pakshaDayNight, bhava bala). null if polar. */
  dayNight: 'day' | 'night' | null
  /*
   * Echoes (panchanga §2.5.4, §8.1). The engine always emits them; they stay optional only so that records built
   * outside the engine (the renderer's mock) still type-check.
   */
  /** The calendar ayanamsa actually used: `panchanga.calendarAyanamsa` with 'chart' resolved (never 'chart'). */
  calendarAyanamsa?: AyanamsaMode
  /**
   * The basis of each ayanamsa-dependent limb (D5′), constant {nakshatra: chart, yoga: calendar, moonSign: chart,
   * sunSign: chart}; `nakshatra` covers the pada and the lord. The UI labels the limbs with the ayanamsa of their
   * basis when `calendarAyanamsa` differs from the chart's mode, and shows no basis labels otherwise.
   */
  basis?: Record<'nakshatra' | 'yoga' | 'moonSign' | 'sunSign', AyanamsaBasis>
  /** The topocentric dual (panchanga §8.2) when `core.positions.topocentric` is on; null otherwise. */
  topocentric?: TopocentricPanchanga | null
  /** Echo of `panchanga.ayana.system` and `panchanga.ritu.system` (panchanga §14.3); the UI names the system. */
  ayanaSystem?: PanchangaSettings['ayana']['system']
  rituSystem?: PanchangaSettings['ritu']['system']
}

export interface TimeSpan {
  start: JdUt
  end: JdUt
}

export interface HoraSpan extends TimeSpan {
  lord: SevenPlanetId
}

/**
 * panchanga §15.5 `quality` column: Amṛta, Śubha, Lābha favourable; Cala neutral; Roga, Kāla, Udvega unfavourable
 * (the labels of DRIK-CH2: Best, Good, Gain; Neutral; Evil, Loss, Bad).
 */
export type ChoghadiyaQuality = 'favourable' | 'neutral' | 'unfavourable'

export interface ChoghadiyaSpan extends TimeSpan {
  lord: SevenPlanetId
  name: 'Udveg' | 'Amrit' | 'Rog' | 'Labh' | 'Shubh' | 'Chal' | 'Kaal'
  /**
   * panchanga §15.5: a function of the lord, from the engine's one table. Always emitted by the engine (every
   * `DayPanchanga` span); optional only so that the renderer's mock day record type-checks.
   */
  quality?: ChoghadiyaQuality
}

/** A window tied to one nakshatra of the day (Varjyam, Amrita kala: plan E6 item 6). */
export interface NakshatraWindow extends TimeSpan {
  /** 0..26 */
  nakshatra: number
}

/** `panchangaPeriods.ts` output for one civil day (plan E6 item 6); every list is empty when undefined (polar). */
export interface PanchangaPeriods {
  /** 0–2 spans per vara, day or night (Muhurta Chintamani). */
  durmuhurta: TimeSpan[]
  /** The 8th night muhurta; null when the night is undefined. */
  nishita: TimeSpan | null
  /** Brāhma muhūrta (ब्राह्म मुहूर्त, panchanga §15.8): the 14th muhūrta of the previous night; null when undefined. */
  brahmaMuhurta: TimeSpan | null
  /** For every nakshatra overlapping the day, 0–2 spans each. */
  varjyam: NakshatraWindow[]
  amritaKala: NakshatraWindow[]
}

/**
 * Tara and Chandra bala of the day against an opened natal chart (plan E6 item 6). One entry per Moon nakshatra /
 * Moon sign span of the day.
 */
export interface NatalDayBala {
  tara: (TimeSpan & { nakshatra: number; tara: TaraInfo })[]
  chandra: (TimeSpan & { sign: SignIndex; houseFromNatalMoon: number })[]
}

/**
 * panchanga §16 output record (per civil day). On an ordinary day (sunrise < sunset < next sunrise) it is E6a's record;
 * on a day that is not ordinary (`flags.polarUndefined`, polar and partly polar days) it is the §16.1 record assembled
 * from the §15 divisions (panchanga §7, §16.2): each item is null, or an empty list, exactly when the events it needs
 * are missing (§15.0.2: the vāra needs the sunrise, the day parts the sunrise and the sunset, the night parts the next
 * sunrise too), and its one SUNRISE_POLAR names the missing events (`data.missing`) and the items not computed.
 */
export interface DayPanchanga {
  /** Civil date "YYYY-MM-DD" at the place. */
  date: string
  place: Place
  /**
   * Wall-clock UTC offset at local noon of `date` under `time.lmtPolicy` (astro-core §4.4) and whether it is the
   * birthplace LMT (lon × 4 min) rather than an offset of the IANA zone. Times are displayed with this clock.
   */
  civilOffset: { minutes: number; birthplaceLmt: boolean }
  sunriseDefinition: SunriseDefinition
  /** The chart's ayanamsa mode. Every ayanamsa-dependent field of this record uses `calendarAyanamsa` (panchanga §2.5.3). */
  ayanamsaMode: AyanamsaMode
  /**
   * The day window W the record's lists are computed over (panchanga §15.0.3, §16.1), on every record: [sunrise, next
   * sunrise) on an ordinary day; [sunrise, sunrise + 1 d) without a next sunrise; local mean midnight to local mean
   * midnight on a date with no sunrise of its own. An item is current at t iff start ≤ t < end.
   */
  window: TimeSpan
  sun: SunTimes
  moonSignAtSunrise: SignIndex | null
  sunSignAtSunrise: SignIndex | null
  vara: { index: WeekdayIndex; lord: SevenPlanetId } | null
  tithi: (DayElementSpan & { paksha: 'shukla' | 'krishna'; numberInPaksha: number })[]
  udayaTithi: number | null
  tithiVriddhi: boolean
  nakshatra: (DayElementSpan & { lord: PlanetId; padaEnds: JdUt[] })[]
  udayaNakshatra: number | null
  nakshatraVriddhi: boolean
  yoga: DayElementSpan[]
  udayaYoga: number | null
  /** PA5 (IR-PA): one yoga holds two sunrises, like `tithiVriddhi` and `nakshatraVriddhi`. */
  yogaVriddhi: boolean
  karana: (DayElementSpan & { name: KaranaName })[]
  /**
   * The Moon's signs over the day window, in order (panchanga §16.1). `start` is when the Moon entered the sign: for the
   * first entry its true ingress before the window (`transitionBefore(λM, index·30, W.start)`, §9.1), for every other
   * entry the previous entry's `end` (§15.13). The engine always sets it; it is optional only so that a record built
   * before it existed still type-checks.
   */
  moonRashi: { index: SignIndex; start?: JdUt; end: JdUt }[]
  sunRashi: { index: SignIndex; sankrantiToday: JdUt | null }
  masa: { amanta: MasaInfo; purnimanta: MasaInfo } | null
  paksha: 'shukla' | 'krishna' | null
  year: YearInfo | null
  ayana: 'uttarayana' | 'dakshinayana' | null
  ritu: Ritu | null
  rahuKalam: TimeSpan | null
  yamaganda: TimeSpan | null
  gulikaKalam: TimeSpan | null
  /** null on Wednesday under `abhijit.wednesday = none`, or without the sunrise or the sunset (§15.0.2). */
  abhijit: TimeSpan | null
  /**
   * 15 day muhurtas of D/15 and 15 night muhurtas of N/15 (panchanga §15.2); a half is `[]` when it is not computed
   * (§15.0.2), and the field is null when neither is.
   */
  muhurtas: { day: TimeSpan[]; night: TimeSpan[] } | null
  /** 24 horas (panchanga §15.4); the 12 of the day only without a next sunrise; empty without a sunset or a sunrise. */
  horas: HoraSpan[]
  /** null when `panchanga.choghadiya.enabled` is off or no half is computed (no DAY, as `muhurtas`); else a half is `[]` when it is not computed (§15.0.2, §16.1). */
  choghadiya: { day: ChoghadiyaSpan[]; night: ChoghadiyaSpan[] } | null
  /**
   * `unavailable`: on a day that is not ordinary, the §15.0.2 keys of what is not computed, in the table's order (e.g.
   * `nightMuhurtas`, `kshayaVriddhi`); absent on an ordinary day.
   */
  flags: { nearBoundary: string[]; polarUndefined: boolean; unavailable?: string[] }
  warnings: ChartWarning[]
  /*
   * Echoes (panchanga §2.5.4): always emitted by the engine; optional only so that the renderer's mock type-checks.
   */
  /** The calendar ayanamsa of every ayanamsa-dependent field here (never 'chart'); compare with `ayanamsaMode`. */
  calendarAyanamsa?: AyanamsaMode
  /** Echo of `panchanga.ayana.system` and `panchanga.ritu.system` (panchanga §14.3); the UI names the system. */
  ayanaSystem?: PanchangaSettings['ayana']['system']
  rituSystem?: PanchangaSettings['ritu']['system']
  /** Durmuhūrta, Niśītha, Brāhma muhūrta, Varjyam, Amṛta kāla (plan E6b). */
  periods?: PanchangaPeriods
  /** Moonrise and moonset on this civil day; null = no such event today (plan E6 item 6). */
  moonEvents?: { moonrise: JdUt | null; moonset: JdUt | null }
  /** Present when the request named a natal chart (plan E6 item 6). */
  natal?: NatalDayBala | null
}
