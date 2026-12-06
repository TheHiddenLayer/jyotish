/**
 * Birth-data form model: parsing and validation of the raw form fields into a ChartInput (astro-core §4.1). Pure.
 */
import type { ChartInput, LocalDateTime, Place, TimeMode } from '@shared/types'

export interface BirthFields {
  name: string
  date: string
  time: string
  placeName: string
  lat: string
  lon: string
  elevation: string
  tz: string
  timeMode: TimeMode
  fixedOffset: string
  notes: string
}

export const EMPTY_FIELDS: BirthFields = {
  name: '',
  date: '',
  time: '12:00:00',
  placeName: '',
  lat: '',
  lon: '',
  elevation: '0',
  tz: '',
  timeMode: 'zone',
  fixedOffset: '+05:30',
  notes: '',
}

/** "+05:30", "-3:30", "+5", "+05:53:28" → minutes (fractional for seconds). */
export function parseOffset(s: string): number | null {
  const m = /^\s*([+\-−])?\s*(\d{1,2})(?::?(\d{2}))?(?::(\d{2}))?\s*$/.exec(s)
  if (!m) return null
  const sign = m[1] === '-' || m[1] === '−' ? -1 : 1
  const h = Number(m[2])
  const mi = Number(m[3] ?? 0)
  const se = Number(m[4] ?? 0)
  if (h > 14 || mi > 59 || se > 59) return null
  return sign * (h * 60 + mi + se / 60)
}

export function formatOffsetInput(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+'
  const t = Math.round(Math.abs(minutes) * 60)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = t % 60
  return `${sign}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}${s ? `:${String(s).padStart(2, '0')}` : ''}`
}

export function parseDate(s: string): Pick<LocalDateTime, 'year' | 'month' | 'day'> | null {
  const m = /^\s*(-?\d{1,4})-(\d{1,2})-(\d{1,2})\s*$/.exec(s)
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  if (month < 1 || month > 12 || day < 1) return null
  const dim = [31, year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 31
  if (day > dim) return null
  return { year, month, day }
}

export function parseTime(s: string): Pick<LocalDateTime, 'hour' | 'minute' | 'second'> | null {
  const m = /^\s*(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s*$/.exec(s)
  if (!m) return null
  const hour = Number(m[1])
  const minute = Number(m[2])
  const second = Number(m[3] ?? 0)
  if (hour > 23 || minute > 59 || second >= 60) return null
  return { hour, minute, second }
}

/** astro-core §1.3 supported civil-date range. */
export function inSupportedRange(d: Pick<LocalDateTime, 'year' | 'month' | 'day'>): boolean {
  const k = d.year * 10000 + d.month * 100 + d.day
  return k >= 18000201 && k <= 23991130
}

export function isValidZone(tz: string): boolean {
  if (!tz) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export interface FieldErrors {
  [field: string]: string
}

/** Validate fields and build a ChartInput; returns errors keyed by field name when invalid. */
export function buildInput(f: BirthFields): { input: ChartInput | null; errors: FieldErrors } {
  const errors: FieldErrors = {}
  const date = parseDate(f.date)
  if (!date) errors.date = 'Use YYYY-MM-DD.'
  else if (!inSupportedRange(date)) errors.date = 'Supported range is 1800-02-01 to 2399-11-30 (astro-core §1.3).'
  const time = parseTime(f.time)
  if (!time) errors.time = 'Use HH:MM:SS (24-hour).'
  const lat = Number(f.lat)
  if (f.lat.trim() === '' || !Number.isFinite(lat) || lat < -90 || lat > 90) errors.lat = 'Latitude −90…90 (north positive).'
  const lon = Number(f.lon)
  if (f.lon.trim() === '' || !Number.isFinite(lon) || lon < -180 || lon > 180) errors.lon = 'Longitude −180…180 (east positive).'
  const elevation = f.elevation.trim() === '' ? 0 : Number(f.elevation)
  if (!Number.isFinite(elevation) || elevation < -500 || elevation > 9000) errors.elevation = 'Elevation in metres (−500…9000).'
  if (f.timeMode === 'zone' && !isValidZone(f.tz)) errors.tz = 'Unknown IANA time zone (e.g. Asia/Kolkata).'
  const off = parseOffset(f.fixedOffset)
  if (f.timeMode === 'fixedOffset' && off === null) errors.fixedOffset = 'Offset like +05:30 or -04:00.'
  if (Object.keys(errors).length || !date || !time) return { input: null, errors }
  const place: Place = {
    name: f.placeName.trim() || `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
    lat,
    lon,
    elevation,
    tz: isValidZone(f.tz) ? f.tz : 'UTC',
  }
  const input: ChartInput = {
    name: f.name.trim() || 'Untitled chart',
    dateTime: { ...date, ...time },
    place,
    timeMode: f.timeMode,
    offsetChoice: null,
    ...(f.timeMode === 'fixedOffset' && off !== null ? { fixedOffsetMinutes: off } : {}),
    ...(f.notes.trim() ? { notes: f.notes.trim() } : {}),
  }
  return { input, errors }
}

const pad = (n: number, w = 2): string => String(Math.trunc(n)).padStart(w, '0')

export function fieldsFromInput(input: ChartInput): BirthFields {
  const d = input.dateTime
  return {
    name: input.name,
    date: `${pad(d.year, 4)}-${pad(d.month)}-${pad(d.day)}`,
    time: `${pad(d.hour)}:${pad(d.minute)}:${pad(d.second)}`,
    placeName: input.place.name,
    lat: String(input.place.lat),
    lon: String(input.place.lon),
    elevation: String(input.place.elevation),
    tz: input.place.tz,
    timeMode: input.timeMode,
    fixedOffset: formatOffsetInput(input.fixedOffsetMinutes ?? 330),
    notes: input.notes ?? '',
  }
}

/** LMT offset of a longitude: lon × 4 minutes (astro-core §4.4). */
export function lmtOffsetMinutes(lon: number): number {
  return lon * 4
}
