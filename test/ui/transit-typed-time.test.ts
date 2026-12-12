/**
 * The Transit view's typed instant (views/Transits.tsx `parseWall` → field text, header, chart request). A typed whole
 * minute is stored as a JD; the ms → JD → ms round trip lands up to ~0.02 ms short, and until 2026-12-08 both the
 * minute key and the IANA wall-clock reader floored it, so about half of all minutes read and computed as the minute
 * before (typed 2028-01-26 20:00 IST → field, header and transit chart at 19:59). display §9.6.0: every reader takes
 * the instant at its nearest millisecond. Every minute of 2026 and 2028 in an Indian and a European zone (DST both
 * ways) must come back exactly as typed, and the chart is requested for that minute; a wall minute read twice (the
 * autumn DST overlap) is its earlier instant, as `parseWall` documents.
 */
import { describe, expect, it } from 'vitest'
import type { Place } from '../../src/shared/types'
import { jdToMs, msToJd, type ZoneSpec } from '../../src/renderer/src/model/time'

interface TransitsModule {
  parseWall: (text: string, z: ZoneSpec) => number | null
  wallText: (jd: number, z: ZoneSpec) => string
  transitInput: (place: Place, jdUt: number) => { dateTime: { year: number; month: number; day: number; hour: number; minute: number; second: number } }
}
const transits = async (): Promise<TransitsModule> => (await import(/* @vite-ignore */ '../../src/renderer/src/views/Transits' + '.tsx')) as TransitsModule

const MIN = 60_000

/** Every wall minute of `year` on `zone`, as typed text, with the UTC minute the view must compute (null in a DST gap). */
function* minutes(year: number, zone: string): Generator<{ text: string; utcMinute: number | null }> {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  // Walk UTC minutes over the year (plus a day each side): each yields the wall text it reads as. A wall minute read
  // twice (DST overlap) is typed once and resolves to its earlier instant; a wall minute never read (DST gap) is absent.
  const seen = new Set<string>()
  for (let u = Date.UTC(year, 0, 1) - 86_400_000; u < Date.UTC(year + 1, 0, 1) + 86_400_000; u += MIN) {
    const parts = Object.fromEntries(fmt.formatToParts(u).map((x) => [x.type, x.value]))
    if (Number(parts['year']) !== year) continue
    const text = `${parts['year']}-${parts['month']}-${parts['day']} ${parts['hour']}:${parts['minute']}`
    if (seen.has(text)) continue
    seen.add(text)
    yield { text, utcMinute: u / MIN }
  }
}

describe('Transit typed instant: every minute reads back and computes as typed (display §9.6.0)', () => {
  for (const zone of ['Asia/Kolkata', 'Europe/London']) {
    for (const year of [2026, 2028]) {
      it(`${zone} ${year}`, async () => {
        const { parseWall, wallText, transitInput } = await transits()
        const z: ZoneSpec = { kind: 'iana', zone, label: zone }
        const place: Place = { name: 'p', lat: 0, lon: 0, elevation: 0, tz: zone }
        let n = 0
        const bad: string[] = []
        for (const { text, utcMinute } of minutes(year, zone)) {
          const jd = parseWall(text, z)
          if (jd === null) { bad.push(`${text}: unparsed`); continue }
          n++
          if (wallText(jd, z) !== text) bad.push(`${text}: field reads ${wallText(jd, z)}`)
          const minute = Math.floor(jdToMs(jd) / MIN) // the view's request key
          if (minute !== utcMinute) bad.push(`${text}: requested UTC minute ${String(minute)}, expected ${String(utcMinute)}`)
          const d = transitInput(place, msToJd(minute * MIN)).dateTime
          const req = Date.UTC(d.year, d.month - 1, d.day, d.hour, d.minute, d.second)
          if (req !== (utcMinute ?? 0) * MIN) bad.push(`${text}: chart input ${new Date(req).toISOString()}`)
          if (bad.length > 5) break
        }
        expect(bad).toEqual([])
        expect(n).toBeGreaterThan(525_000) // a whole year of minutes (366 × 1440 = 527 040 in 2028; DST gap absent)
      }, 120_000)
    }
  }

  it('the DST overlap is the earlier reading: London 2026-10-25 01:30 is BST (00:30Z), not GMT', async () => {
    const { parseWall, wallText } = await transits()
    const z: ZoneSpec = { kind: 'iana', zone: 'Europe/London', label: 'Europe/London' }
    const jd = parseWall('2026-10-25 01:30', z) as number
    expect(jdToMs(jd)).toBe(Date.parse('2026-10-25T00:30:00Z'))
    expect(wallText(jd, z)).toBe('2026-10-25 01:30')
    // the gap is shifted by the gap: 2026-03-29 01:30 does not exist and reads 02:30 BST (01:30Z)
    const g = parseWall('2026-03-29 01:30', z) as number
    expect(jdToMs(g)).toBe(Date.parse('2026-03-29T01:30:00Z'))
    expect(wallText(g, z)).toBe('2026-03-29 02:30')
  })

  it('the reported case: 2028-01-26 20:00 IST', async () => {
    const { parseWall, wallText } = await transits()
    const z: ZoneSpec = { kind: 'iana', zone: 'Asia/Kolkata', label: 'Asia/Kolkata' }
    const jd = parseWall('2028-01-26 20:00', z)
    expect(jd).not.toBeNull()
    expect(wallText(jd as number, z)).toBe('2028-01-26 20:00')
    expect(Math.floor(jdToMs(jd as number) / MIN) * MIN).toBe(Date.parse('2028-01-26T14:30:00Z'))
  })
})
