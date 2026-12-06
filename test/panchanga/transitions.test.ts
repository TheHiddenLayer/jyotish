/**
 * Element transition instants (spec panchanga §9.1), place-independent: every vector of §17.2 (end times, start
 * times, Moon/Sun rashi, pada ends), §17.3 (new/full moons vs SE and PAC), §17.5 (sankrantis vs SE and DRIK).
 * Tolerances (spec §17 intro): COMPUTED ±1 s; PAC ±1 min; DRIK tithi/karana ±2 min, nakshatra ±2 min, yoga ±3 min,
 * sankranti DRIK +5 … +12 min later than SE.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { initEphemeris } from '@engine/ephemeris'
import { mergeCalcSettings } from '@engine/settings'
import {
  elementEnd,
  elementIndexAt,
  elementSpanAt,
  elementStart,
  elementsInWindow,
  nextLunarPhase,
  nextSankranti,
  sankrantisBetween,
  type PanchangaElement,
} from '@engine/panchanga'
import { CEST, dsec, EPHE, H, IST, jdAt } from './helpers'

beforeAll(() => initEphemeris(EPHE))

type El = 'tithi' | 'nakshatra' | 'yoga' | 'karana'
/** [element, 0-based index, end (local "YYYY-MM-DD hh:mm:ss"), DRIK "hh:mm" (same local date) or null] */
type Item = [El, number, string, string | null]

interface Row {
  label: string
  offset: number
  items: Item[]
}

// spec panchanga §17.2, every row and every value. Index = spec "No." − 1 for tithi/nakshatra/yoga; karana k as printed.
const ROWS: Row[] = [
  {
    label: '2024-10-31 Delhi',
    offset: IST,
    items: [
      ['tithi', 28, '2024-10-31 15:53:23', '15:52'], ['tithi', 29, '2024-11-01 18:17:09', null],
      ['nakshatra', 13, '2024-11-01 00:44:41', '00:45'], ['nakshatra', 14, '2024-11-02 03:31:03', null],
      ['yoga', 0, '2024-10-31 09:50:29', '09:51'], ['yoga', 1, '2024-11-01 10:40:45', null],
      ['karana', 57, '2024-10-31 15:53:23', '15:52'], ['karana', 58, '2024-11-01 05:07:19', '05:06'], ['karana', 59, '2024-11-01 18:17:09', null],
    ],
  },
  {
    label: '2024-11-01 Delhi',
    offset: IST,
    items: [
      ['tithi', 29, '2024-11-01 18:17:09', '18:16'], ['tithi', 0, '2024-11-02 20:22:23', null],
      ['nakshatra', 14, '2024-11-02 03:31:03', '03:31'], ['nakshatra', 15, '2024-11-03 05:58:27', null],
      ['yoga', 1, '2024-11-01 10:40:45', '10:41'], ['yoga', 2, '2024-11-02 11:17:58', null],
      ['karana', 59, '2024-11-01 18:17:09', '18:16'], ['karana', 0, '2024-11-02 07:22:19', null],
    ],
  },
  {
    label: '2025-01-14 Delhi',
    offset: IST,
    items: [
      ['tithi', 15, '2025-01-15 03:21:42', '03:21'], ['tithi', 16, '2025-01-16 03:23:44', '03:23'],
      ['nakshatra', 6, '2025-01-14 10:17:01', '10:17'], ['nakshatra', 7, '2025-01-15 10:28:09', '10:28'],
      ['yoga', 0, '2025-01-15 02:58:16', '02:59'], ['yoga', 1, '2025-01-16 01:46:29', null],
      ['karana', 30, '2025-01-14 15:34:59', '15:34'], ['karana', 31, '2025-01-15 03:21:42', '03:21'], ['karana', 32, '2025-01-15 15:17:45', null],
    ],
  },
  {
    label: '2025-02-27 Delhi',
    offset: IST,
    items: [
      ['tithi', 28, '2025-02-27 08:55:09', '08:54'], ['tithi', 29, '2025-02-28 06:14:50', '06:14'], ['tithi', 0, '2025-03-01 03:16:47', null],
      ['nakshatra', 22, '2025-02-27 15:43:45', '15:43'], ['nakshatra', 23, '2025-02-28 13:40:30', null],
      ['yoga', 19, '2025-02-27 23:40:54', '23:41'], ['yoga', 20, '2025-02-28 20:07:40', null],
      ['karana', 57, '2025-02-27 08:55:09', '08:54'], ['karana', 58, '2025-02-27 19:37:46', '19:37'], ['karana', 59, '2025-02-28 06:14:50', '06:14'], ['karana', 0, '2025-02-28 16:47:28', null],
    ],
  },
  {
    label: '2025-04-29 Delhi',
    offset: IST,
    items: [
      ['tithi', 1, '2025-04-29 17:31:35', '17:31'], ['tithi', 2, '2025-04-30 14:12:30', null],
      ['nakshatra', 2, '2025-04-29 18:47:07', '18:47'], ['nakshatra', 3, '2025-04-30 16:18:04', null],
      ['yoga', 3, '2025-04-29 15:53:34', '15:54'], ['yoga', 4, '2025-04-30 12:01:28', null],
      ['karana', 2, '2025-04-29 07:19:33', '07:19'], ['karana', 3, '2025-04-29 17:31:35', '17:31'], ['karana', 4, '2025-04-30 03:48:49', '03:48'], ['karana', 5, '2025-04-30 14:12:30', null],
    ],
  },
  {
    label: '2025-10-20 Delhi',
    offset: IST,
    items: [
      ['tithi', 28, '2025-10-20 15:45:27', '15:44'], ['tithi', 29, '2025-10-21 17:55:11', null],
      ['nakshatra', 12, '2025-10-20 20:16:57', '20:17'], ['nakshatra', 13, '2025-10-21 22:58:56', null],
      ['yoga', 26, '2025-10-21 02:34:56', '02:35'], ['yoga', 0, '2025-10-22 03:16:16', null],
      ['karana', 57, '2025-10-20 15:45:27', '15:44'], ['karana', 58, '2025-10-21 04:48:31', '04:47'], ['karana', 59, '2025-10-21 17:55:11', null],
    ],
  },
  {
    label: '2025-10-21 Delhi',
    offset: IST,
    items: [
      ['tithi', 29, '2025-10-21 17:55:11', '17:54'], ['tithi', 0, '2025-10-22 20:17:14', null],
      ['nakshatra', 13, '2025-10-21 22:58:56', '22:59'], ['nakshatra', 14, '2025-10-23 01:51:49', null],
      ['yoga', 0, '2025-10-22 03:16:16', '03:17'], ['yoga', 1, '2025-10-23 04:05:36', null],
      ['karana', 59, '2025-10-21 17:55:11', '17:54'], ['karana', 0, '2025-10-22 07:04:55', null],
    ],
  },
  {
    label: '2025-12-19 Delhi',
    offset: IST,
    items: [
      ['tithi', 29, '2025-12-20 07:13:21', null],
      ['nakshatra', 17, '2025-12-19 22:51:25', '22:51'], ['nakshatra', 18, '2025-12-21 01:21:49', null],
      ['yoga', 8, '2025-12-19 15:46:49', '15:47'], ['yoga', 9, '2025-12-20 16:17:19', null],
      ['karana', 58, '2025-12-19 18:08:19', '18:07'], ['karana', 59, '2025-12-20 07:13:21', null],
    ],
  },
  {
    label: '2026-04-20 Delhi',
    offset: IST,
    items: [
      ['tithi', 2, '2026-04-20 07:28:01', '07:27'], ['tithi', 3, '2026-04-21 04:15:21', null], ['tithi', 4, '2026-04-22 01:20:21', null],
      ['nakshatra', 3, '2026-04-21 02:08:33', '02:08'], ['nakshatra', 4, '2026-04-21 23:58:41', null],
      ['yoga', 3, '2026-04-20 16:11:17', '16:11'], ['yoga', 4, '2026-04-21 12:31:17', null],
      ['karana', 5, '2026-04-20 07:28:01', '07:27'], ['karana', 6, '2026-04-20 17:49:59', '17:49'], ['karana', 7, '2026-04-21 04:15:21', '04:14'], ['karana', 8, '2026-04-21 14:45:10', null],
    ],
  },
  {
    label: '2026-05-10 Delhi',
    offset: IST,
    items: [
      ['tithi', 22, '2026-05-10 15:07:03', '15:06'], ['tithi', 23, '2026-05-11 15:25:04', null],
      ['nakshatra', 22, '2026-05-11 00:50:16', '00:50'], ['nakshatra', 23, '2026-05-12 01:28:52', null],
      ['yoga', 24, '2026-05-11 02:09:02', '02:09'], ['yoga', 25, '2026-05-12 01:04:29', null],
      ['karana', 45, '2026-05-10 15:07:03', '15:06'], ['karana', 46, '2026-05-11 03:22:09', '03:21'], ['karana', 47, '2026-05-11 15:25:04', null],
    ],
  },
  {
    label: '2026-06-05 Delhi',
    offset: IST,
    items: [
      ['tithi', 19, '2026-06-06 01:20:43', '01:20'], ['tithi', 20, '2026-06-07 02:41:41', null],
      ['nakshatra', 21, '2026-06-06 06:03:34', null],
      ['yoga', 24, '2026-06-05 09:42:40', '09:43'], ['yoga', 25, '2026-06-06 10:04:39', null],
      ['karana', 38, '2026-06-05 12:28:51', '12:28'], ['karana', 39, '2026-06-06 01:20:43', '01:20'], ['karana', 40, '2026-06-06 14:05:22', null],
    ],
  },
  {
    label: '2026-06-15 Delhi',
    offset: IST,
    items: [
      ['tithi', 29, '2026-06-15 08:24:10', '08:23'], ['tithi', 0, '2026-06-16 04:31:22', '04:30'], ['tithi', 1, '2026-06-17 00:52:54', null],
      ['nakshatra', 4, '2026-06-15 19:08:38', '19:08'], ['nakshatra', 5, '2026-06-16 16:12:32', null],
      ['yoga', 8, '2026-06-15 08:55:46', '08:56'], ['yoga', 9, '2026-06-16 04:39:12', '04:39'], ['yoga', 10, '2026-06-17 00:34:51', null],
      ['karana', 59, '2026-06-15 08:24:10', '08:23'], ['karana', 0, '2026-06-15 18:26:40', '18:26'], ['karana', 1, '2026-06-16 04:31:22', '04:30'], ['karana', 2, '2026-06-16 14:39:40', null],
    ],
  },
  {
    label: '2026-06-20 Delhi',
    offset: IST,
    items: [
      ['tithi', 5, '2026-06-20 15:47:10', '15:46'], ['tithi', 6, '2026-06-21 15:21:10', null],
      ['nakshatra', 9, '2026-06-20 09:26:00', null], ['nakshatra', 10, '2026-06-21 09:31:36', null],
      ['yoga', 14, '2026-06-20 12:48:30', null], ['yoga', 15, '2026-06-21 11:21:34', null],
      ['karana', 11, '2026-06-20 15:47:10', null], ['karana', 12, '2026-06-21 03:28:18', null], ['karana', 13, '2026-06-21 15:21:10', null],
    ],
  },
  {
    label: '2026-07-05 Delhi',
    offset: IST,
    items: [
      ['tithi', 19, '2026-07-05 13:31:18', '13:30'], ['tithi', 20, '2026-07-06 13:47:44', null],
      ['nakshatra', 23, '2026-07-05 15:12:57', null], ['nakshatra', 24, '2026-07-06 16:07:54', null],
      ['yoga', 2, '2026-07-05 16:40:17', null], ['yoga', 3, '2026-07-06 15:51:13', null],
      ['karana', 39, '2026-07-05 13:31:18', null], ['karana', 40, '2026-07-06 01:44:07', null], ['karana', 41, '2026-07-06 13:47:44', null],
    ],
  },
  {
    label: '2025-01-14 Chennai (same instants)',
    offset: IST,
    items: [
      ['tithi', 15, '2025-01-15 03:21:42', '03:21'],
      ['nakshatra', 6, '2025-01-14 10:17:01', '10:17'],
      ['yoga', 0, '2025-01-15 02:58:16', '02:58'],
      ['karana', 30, '2025-01-14 15:34:59', '15:34'], ['karana', 31, '2025-01-15 03:21:42', '03:21'],
    ],
  },
  {
    label: '2025-06-21 Trondheim (CEST)',
    offset: CEST,
    items: [
      ['tithi', 24, '2025-06-21 03:49:17', '03:48'], ['tithi', 25, '2025-06-22 00:58:08', '00:57'], ['tithi', 26, '2025-06-22 21:52:34', null],
      ['nakshatra', 0, '2025-06-21 16:20:27', '16:20'], ['nakshatra', 1, '2025-06-22 14:08:38', null],
      ['yoga', 5, '2025-06-21 16:59:06', null], ['yoga', 6, '2025-06-22 13:27:22', null],
      ['karana', 49, '2025-06-21 03:49:17', null], ['karana', 50, '2025-06-21 14:25:56', null], ['karana', 51, '2025-06-22 00:58:08', null], ['karana', 52, '2025-06-22 11:26:42', null],
    ],
  },
]

/** spec §17 tolerances vs DRIK, minutes. */
const DRIK_TOL_MIN: Record<El, number> = { tithi: 2, karana: 2, nakshatra: 2, yoga: 3 }

describe('spec panchanga §17.2 element end instants (COMPUTED ±1 s) and DRIK-DP cross-check', () => {
  for (const row of ROWS) {
    describe(row.label, () => {
      it.each(row.items.map((it) => [`${it[0]} ${it[1]} → ${it[2]}`, it] as const))('%s', (_n, [el, idx, endStr, drik]) => {
        const expected = jdAt(endStr, row.offset)
        const inside = expected - 120 / 86400 // 2 min before the end lies inside the element
        expect(elementIndexAt(el, inside, H)).toBe(idx)
        const end = elementEnd(el, idx, inside, H)
        expect(Math.abs(dsec(end, expected))).toBeLessThanOrEqual(1)
        // the next element starts exactly at the end (half-open)
        expect(elementIndexAt(el, end + 1e-7, H)).toBe((idx + 1) % (el === 'tithi' ? 30 : el === 'karana' ? 60 : 27))
        if (drik !== null) {
          const drikJd = jdAt(`${endStr.slice(0, 10)} ${drik}`, row.offset)
          expect(Math.abs(dsec(end, drikJd)) / 60).toBeLessThanOrEqual(DRIK_TOL_MIN[el])
        }
      })
    })
  }

  it('DRIK tithi/karana ends are 0–1.5 min earlier than SE (spec §1.4), allowing for the minute display', () => {
    for (const row of ROWS) {
      for (const [el, , endStr, drik] of row.items) {
        if (drik === null || (el !== 'tithi' && el !== 'karana')) continue
        const se = jdAt(endStr, row.offset)
        const d = dsec(se, jdAt(`${endStr.slice(0, 10)} ${drik}`, row.offset)) / 60
        expect(d).toBeGreaterThanOrEqual(-0.1)
        expect(d).toBeLessThanOrEqual(2)
      }
    }
  })

  it('Shatabhisha pada ends 2025-02-27/28 (COMPUTED ±1 s; DRIK padas 21:14, 02:44)', () => {
    const start = jdAt('2025-02-27 15:43:45', IST)
    const exp = ['2025-02-27 21:14:48', '2025-02-28 02:44:30', '2025-02-28 08:13:02', '2025-02-28 13:40:30']
    // global pada index 92..95 (Shatabhisha = nak 23, 4 × 23 = 92)
    let t = start + 60 / 86400
    exp.forEach((e, k) => {
      const p = 92 + k
      expect(elementIndexAt('pada', t, H)).toBe(p)
      const end = elementEnd('pada', p, t, H)
      expect(Math.abs(dsec(end, jdAt(e, IST)))).toBeLessThanOrEqual(1)
      t = end + 60 / 86400
    })
    expect(Math.abs(dsec(jdAt('2025-02-27 21:14:48', IST), jdAt('2025-02-27 21:14', IST))) / 60).toBeLessThan(2)
    expect(Math.abs(dsec(jdAt('2025-02-28 02:44:30', IST), jdAt('2025-02-28 02:44', IST))) / 60).toBeLessThan(2)
  })
})

describe('spec panchanga §17.2 start-time vectors (reference instant 2025-01-14 12:00 IST)', () => {
  const ref = jdAt('2025-01-14 12:00:00', IST)
  const cases: [PanchangaElement, number, string, string][] = [
    ['tithi', 15, '2025-01-14 03:56:55', '2025-01-15 03:21:42'],
    ['nakshatra', 7, '2025-01-14 10:17:01', '2025-01-15 10:28:09'],
    ['yoga', 0, '2025-01-14 04:38:56', '2025-01-15 02:58:16'],
    ['karana', 30, '2025-01-14 03:56:55', '2025-01-14 15:34:59'],
  ]
  it.each(cases)('%s %i', (el, idx, s, e) => {
    const span = elementSpanAt(el, ref, H)
    expect(span.index).toBe(idx)
    expect(Math.abs(dsec(span.start, jdAt(s, IST)))).toBeLessThanOrEqual(1)
    expect(Math.abs(dsec(span.end, jdAt(e, IST)))).toBeLessThanOrEqual(1)
    expect(span.elapsedFraction).toBeGreaterThanOrEqual(0)
    expect(span.elapsedFraction).toBeLessThan(1)
    // elementStart agrees with the span
    expect(Math.abs(dsec(elementStart(el, idx, ref, H), span.start))).toBeLessThan(0.02)
  })
})

describe('spec panchanga §17.2 Moon and Sun rashi', () => {
  it('2024-10-31 Moon in Kanya until 11:15:38 IST (DRIK "Kanya upto 11:15 AM")', () => {
    const t = jdAt('2024-10-31 06:00:00', IST)
    expect(elementIndexAt('moonRashi', t, H)).toBe(5)
    const end = elementEnd('moonRashi', 5, t, H)
    expect(Math.abs(dsec(end, jdAt('2024-10-31 11:15:38', IST)))).toBeLessThanOrEqual(1)
    expect(Math.abs(dsec(end, jdAt('2024-10-31 11:15', IST)))).toBeLessThan(120)
  })
  it('2026-06-15 Sun in Vrishabha until 12:53:01 IST (DRIK 12:59, +6 min per §1.4)', () => {
    const t = jdAt('2026-06-15 06:00:00', IST)
    expect(elementIndexAt('sunRashi', t, H)).toBe(1)
    const end = elementEnd('sunRashi', 1, t, H)
    expect(Math.abs(dsec(end, jdAt('2026-06-15 12:53:01', IST)))).toBeLessThanOrEqual(1)
    const drikMin = dsec(jdAt('2026-06-15 12:59', IST), end) / 60
    expect(drikMin).toBeGreaterThanOrEqual(5)
    expect(drikMin).toBeLessThanOrEqual(12)
  })
})

describe('spec panchanga §1.2 / §17.2 JPL-checked instants and ayanamsa independence of tithi (§3)', () => {
  const jpl = ['2024-11-01 18:17:09', '2025-01-15 03:21:42', '2025-10-21 17:55:11', '2026-04-21 04:15:21']
  it.each(jpl)('tithi end %s reproduced', (s) => {
    const e = jdAt(s, IST)
    const t = e - 600 / 86400
    const idx = elementIndexAt('tithi', t, H)
    expect(Math.abs(dsec(elementEnd('tithi', idx, t, H), e))).toBeLessThanOrEqual(1)
  })
  it('tithi end is the same under KRISHNAMURTI ayanamsa (λM − λS cancels the ayanamsa)', () => {
    const kp = mergeCalcSettings({ core: { ayanamsa: { mode: 'KRISHNAMURTI' } } })
    const e = jdAt('2025-01-15 03:21:42', IST)
    const t = e - 600 / 86400
    expect(Math.abs(dsec(elementEnd('tithi', 15, t, kp), elementEnd('tithi', 15, t, H)))).toBeLessThan(0.05)
  })
  it('topocentric chart setting does not change panchanga (geocentric by spec)', () => {
    const topo = mergeCalcSettings({ core: { positions: { topocentric: true } } })
    const e = jdAt('2025-01-14 10:17:01', IST)
    const t = e - 600 / 86400
    expect(Math.abs(dsec(elementEnd('nakshatra', 6, t, topo), e))).toBeLessThanOrEqual(1)
  })
  it('elementsInWindow returns consecutive half-open spans', () => {
    const w0 = jdAt('2025-02-27 06:48:17', IST)
    const w1 = jdAt('2025-02-28 06:47:16', IST)
    const l = elementsInWindow('tithi', w0, w1, H)
    expect(l.map((e) => e.index)).toEqual([28, 29, 0])
    for (let i = 1; i < l.length; i++) expect(l[i]?.start).toBe(l[i - 1]?.end)
  })
})

// spec panchanga §17.3: [phase E, PAC IST (minute), SE IST (second)]
const PHASES: [0 | 90 | 180 | 270, string, string][] = [
  [180, '2025-12-05 04:44', '2025-12-05 04:44:05'],
  [0, '2025-12-20 07:13', '2025-12-20 07:13:21'],
  [180, '2026-01-03 15:33', '2026-01-03 15:32:55'],
  [0, '2026-01-19 01:22', '2026-01-19 01:21:59'],
  [180, '2026-02-02 03:39', '2026-02-02 03:39:15'],
  [0, '2026-02-17 17:31', '2026-02-17 17:31:09'],
  [180, '2026-03-03 17:08', '2026-03-03 17:07:54'],
  [0, '2026-03-19 06:53', '2026-03-19 06:53:29'],
  [180, '2026-04-02 07:42', '2026-04-02 07:41:58'],
  [0, '2026-04-17 17:22', '2026-04-17 17:21:49'],
  [180, '2026-05-01 22:53', '2026-05-01 22:53:11'],
  [0, '2026-05-17 01:31', '2026-05-17 01:31:03'],
  [180, '2026-05-31 14:15', '2026-05-31 14:15:13'],
  [0, '2026-06-15 08:24', '2026-06-15 08:24:10'],
  [180, '2026-06-30 05:27', '2026-06-30 05:26:42'],
  [0, '2026-07-14 15:14', '2026-07-14 15:13:37'],
  [180, '2026-07-29 20:06', '2026-07-29 20:05:44'],
  [0, '2026-08-12 23:07', '2026-08-12 23:06:45'],
  [180, '2026-08-28 09:48', '2026-08-28 09:48:32'],
  [0, '2026-09-11 08:57', '2026-09-11 08:57:00'],
  [180, '2026-09-26 22:19', '2026-09-26 22:19:03'],
  [0, '2026-10-10 21:20', '2026-10-10 21:20:05'],
  [180, '2026-10-26 09:42', '2026-10-26 09:41:49'],
  [0, '2026-11-09 12:32', '2026-11-09 12:32:07'],
  [180, '2026-11-24 20:23', '2026-11-24 20:23:34'],
  [0, '2026-12-09 06:22', '2026-12-09 06:21:51'],
  [180, '2026-12-24 06:58', '2026-12-24 06:58:14'],
  [0, '2027-01-08 01:54', '2027-01-08 01:54:24'],
  [90, '2026-01-26 10:17', '2026-01-26 10:17:24'],
  [270, '2026-01-10 21:18', '2026-01-10 21:18:24'],
  [90, '2026-07-21 16:36', '2026-07-21 16:35:36'],
  [270, '2026-07-08 00:59', '2026-07-08 00:59:00'],
]

describe('spec panchanga §17.3 new/full moons and quarters: SE (±1 s) and PAC-PH (±1 min)', () => {
  it.each(PHASES)('E = %i at PAC %s', (phase, pac, se) => {
    const seJd = jdAt(se, IST)
    const t = nextLunarPhase(phase, seJd - 1, H)
    expect(Math.abs(dsec(t, seJd))).toBeLessThanOrEqual(1)
    expect(Math.abs(dsec(t, jdAt(pac, IST))) / 60).toBeLessThanOrEqual(1)
  })
})

// spec panchanga §17.5: [λS, SE UT "YYYY-MM-DD hh:mm:ss", DRIK IST "YYYY-MM-DD hh:mm" or null]
const SANKRANTIS: [number, string, string | null][] = [
  [270, '2024-01-14 21:13:44', '2024-01-15 02:54'],
  [300, '2024-02-13 10:13:52', '2024-02-13 15:54'],
  [330, '2024-03-14 07:06:19', '2024-03-14 12:46'],
  [0, '2024-04-13 15:34:24', '2024-04-13 21:15'],
  [30, '2024-05-14 12:23:43', '2024-05-14 18:04'],
  [60, '2024-06-14 18:57:22', '2024-06-15 00:38'],
  [90, '2024-07-16 05:48:59', '2024-07-16 11:29'],
  [120, '2024-08-16 14:14:24', '2024-08-16 19:54'],
  [150, '2024-09-16 14:12:58', '2024-09-16 19:53'],
  [180, '2024-10-17 02:12:38', '2024-10-17 07:52'],
  [210, '2024-11-16 02:02:02', '2024-11-16 07:41'],
  [240, '2024-12-15 16:41:11', '2024-12-15 22:19'],
  [270, '2025-01-14 03:25:42', '2025-01-14 09:03'],
  [300, '2025-02-12 16:26:12', '2025-02-12 22:04'],
  [330, '2025-03-14 13:20:41', '2025-03-14 18:59'],
  [0, '2025-04-13 21:51:26', '2025-04-14 03:30'],
  [30, '2025-05-14 18:42:02', '2025-05-15 00:21'],
  [60, '2025-06-15 01:14:27', '2025-06-15 06:53'],
  [90, '2025-07-16 12:02:23', '2025-07-16 17:40'],
  [120, '2025-08-16 20:22:55', '2025-08-17 02:00'],
  [150, '2025-09-16 20:17:38', '2025-09-17 01:55'],
  [180, '2025-10-17 08:16:17', '2025-10-17 13:54'],
  [210, '2025-11-16 08:07:37', '2025-11-16 13:45'],
  [240, '2025-12-15 22:50:06', '2025-12-16 04:27'],
  [270, '2026-01-14 09:37:20', null],
  [300, '2026-02-12 22:38:59', null],
  [330, '2026-03-14 19:33:04', null],
  [0, '2026-04-14 04:02:39', null],
  [30, '2026-05-15 00:52:02', null],
  [60, '2026-06-15 07:23:01', '2026-06-15 12:59'],
  [90, '2026-07-16 18:09:23', null],
  [120, '2026-08-17 02:28:46', null],
  [150, '2026-09-17 02:22:58', null],
  [180, '2026-10-17 14:21:42', null],
  [210, '2026-11-16 14:13:13', null],
  [240, '2026-12-16 04:55:03', null],
]

describe('spec panchanga §17.5 sankranti instants: SE (±1 s) and DRIK-SK (+5 … +12 min later)', () => {
  it.each(SANKRANTIS)('λS = %i at %s UT', (lon, ut, drik) => {
    const se = jdAt(ut, 0)
    const r = nextSankranti(se - 3, H, lon / 30)
    expect(r.sign).toBe(lon / 30)
    expect(Math.abs(dsec(r.jdUt, se))).toBeLessThanOrEqual(1)
    if (drik !== null) {
      const d = dsec(jdAt(drik, IST), r.jdUt) / 60
      expect(d).toBeGreaterThanOrEqual(5)
      expect(d).toBeLessThanOrEqual(12)
    }
  })
  it('the SE IST column equals UT + 5:30 (table self-consistency) for Makara 2025', () => {
    expect(Math.abs(dsec(jdAt('2025-01-14 08:55:42', IST), jdAt('2025-01-14 03:25:42', 0)))).toBeLessThan(1e-3)
  })
  it('sankrantisBetween lists all 12 sankrantis of 2026 in order', () => {
    const l = sankrantisBetween(jdAt('2026-01-01 00:00:00', 0), jdAt('2027-01-01 00:00:00', 0), H)
    expect(l.map((x) => x.sign)).toEqual([9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8])
    const exp2026 = SANKRANTIS.filter(([, ut]) => ut.startsWith('2026'))
    l.forEach((x, i) => expect(Math.abs(dsec(x.jdUt, jdAt(exp2026[i]?.[1] ?? '', 0)))).toBeLessThanOrEqual(1))
  })
})
