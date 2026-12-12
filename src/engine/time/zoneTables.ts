/**
 * Frozen zone tables of astro-core §4.4 and §4.7 (W1 owner E4b). Data only: transcribed from the IANA tz database
 * release 2026f (TZ-MAIN main data `tzdata.zi` and `zdump -v`; TZ-BZ `backzone`), never read from the runtime.
 * - `SEGMENTS` (§4.4 LM-2, table LM-T1): every non-first line of a main-data `Zone` whose first line is `LMT`, with
 *   RULES `-` and FORMAT `LMT` (a second LMT line) or a city mean time `xMT` whose offset is not a multiple of 15 min
 *   (rows #1–#109); and (LM-2 (b), rows #110–#114) the named mean times not spelled `xMT` (Newfoundland `NST`) or kept
 *   by a line with a rule name (Bermuda `BMT`, Moscow `MMT` 1916–1917), up to the zone's first summer time.
 *   Rows #5 and #83 (FORMAT `LMT`, comment `# Lisbon MT`) carry the abbreviation `Lisbon MT` (LM-2).
 *   Bounds are UTC, half-open `[from, until)`, converted with zic's rules (`u` = UT, `s` = standard, none = wall clock
 *   of the line that ends).
 * - `ALIASES` (§4.4 LM-2): the main-data `Link` names whose target has a `SEGMENTS` row or a `TERRITORIES` entry, minus
 *   the backzone names; `LEGACY_IDS` (LM-1): ICU's three-letter ids, read as their target.
 * - `NO_LOCAL_TIME` (§4.4 LM-3): zones whose first line is `-00` (no local time) instead of `LMT`.
 * - `LEGAL` (§4.4 LM-6): the verified legal mean times (decision D10's allow-list), with their citations.
 * - `TERRITORIES` (§4.4 LM-10): areas whose legal time was not their zone's (Alsace-Moselle 1871–1918; Ireland under
 *   Europe/London 1847–1916: local mean time until 1880-08-02, then Dublin Mean Time); `ROW_STARTS_AT_BIRTHPLACE`
 *   (LM-10, R8): Europe/Dublin's DMT row read from that same per-birthplace start inside Ireland.
 * - `BACKZONE` (§4.7 table ZR-T1): every name TZ-BZ 2026f defines, with the main-data zone the runtime gives it;
 *   `BACKZONE_LEGAL` (§4.7 ZR-2): the backzone legal time the runtime does not give (Stockholm SET 1879–1900).
 * Every lookup by zone id is ASCII case-insensitive (LM-1). test/core/time.test.ts checks every `SEGMENTS` row
 * against the runtime's zone data (LM-2 consistency) and every backzone name's validity.
 */

import type { LegalMeanTimeId, TerritoryId } from '@shared/types'

/** One `SEGMENTS` row: [id, zone, abbreviation, offset ±h:mm:ss, from (UTC, inclusive), until (UTC, exclusive), offset = LMT-line offset]. */
type SegmentRow = readonly [id: number, zone: string, abbr: string, offset: string, from: string, until: string, eqLmtLine: boolean]

const SEGMENT_ROWS: readonly SegmentRow[] = [
  [1, 'Africa/Algiers', 'PMT', '+0:09:21', '1891-03-15T23:47:48Z', '1911-03-10T23:50:39Z', false],
  [2, 'Africa/Lagos', 'LMT', '+0:13:35', '1908-07-01T00:00:00Z', '1913-12-31T23:46:25Z', true],
  [3, 'Africa/Monrovia', 'MMT', '-0:43:08', '1882-01-01T00:43:08Z', '1919-03-01T00:43:08Z', true],
  [4, 'Africa/Monrovia', 'MMT', '-0:44:30', '1919-03-01T00:43:08Z', '1972-01-07T00:44:30Z', false],
  [5, 'Africa/Sao_Tome', 'Lisbon MT', '-0:36:45', '1883-12-31T23:33:04Z', '1912-01-01T00:00:00Z', false],
  [6, 'Africa/Tunis', 'PMT', '+0:09:21', '1881-05-11T23:19:16Z', '1911-03-10T23:50:39Z', false],
  [7, 'America/Adak', 'LMT', '-11:46:38', '1867-10-19T00:31:13Z', '1900-08-20T23:46:38Z', false],
  [8, 'America/Anchorage', 'LMT', '-9:59:36', '1867-10-19T00:31:13Z', '1900-08-20T21:59:36Z', false],
  [9, 'America/Argentina/Buenos_Aires', 'CMT', '-4:16:48', '1894-10-31T03:53:48Z', '1920-05-01T04:16:48Z', false],
  [10, 'America/Argentina/Catamarca', 'CMT', '-4:16:48', '1894-10-31T04:23:08Z', '1920-05-01T04:16:48Z', false],
  [11, 'America/Argentina/Cordoba', 'CMT', '-4:16:48', '1894-10-31T04:16:48Z', '1920-05-01T04:16:48Z', true],
  [12, 'America/Argentina/Jujuy', 'CMT', '-4:16:48', '1894-10-31T04:21:12Z', '1920-05-01T04:16:48Z', false],
  [13, 'America/Argentina/La_Rioja', 'CMT', '-4:16:48', '1894-10-31T04:27:24Z', '1920-05-01T04:16:48Z', false],
  [14, 'America/Argentina/Mendoza', 'CMT', '-4:16:48', '1894-10-31T04:35:16Z', '1920-05-01T04:16:48Z', false],
  [15, 'America/Argentina/Rio_Gallegos', 'CMT', '-4:16:48', '1894-10-31T04:36:52Z', '1920-05-01T04:16:48Z', false],
  [16, 'America/Argentina/Salta', 'CMT', '-4:16:48', '1894-10-31T04:21:40Z', '1920-05-01T04:16:48Z', false],
  [17, 'America/Argentina/San_Juan', 'CMT', '-4:16:48', '1894-10-31T04:34:04Z', '1920-05-01T04:16:48Z', false],
  [18, 'America/Argentina/San_Luis', 'CMT', '-4:16:48', '1894-10-31T04:25:24Z', '1920-05-01T04:16:48Z', false],
  [19, 'America/Argentina/Tucuman', 'CMT', '-4:16:48', '1894-10-31T04:20:52Z', '1920-05-01T04:16:48Z', false],
  [20, 'America/Argentina/Ushuaia', 'CMT', '-4:16:48', '1894-10-31T04:33:12Z', '1920-05-01T04:16:48Z', false],
  [21, 'America/Asuncion', 'AMT', '-3:50:40', '1890-01-01T03:50:40Z', '1931-10-10T03:50:40Z', true],
  [22, 'America/Bogota', 'BMT', '-4:56:16', '1884-03-13T04:56:16Z', '1914-11-23T04:56:16Z', true],
  [23, 'America/Caracas', 'CMT', '-4:27:40', '1890-01-01T04:27:44Z', '1912-02-12T04:27:40Z', false],
  [24, 'America/Costa_Rica', 'SJMT', '-5:36:13', '1890-01-01T05:36:13Z', '1921-01-15T05:36:13Z', true],
  [25, 'America/Coyhaique', 'SMT', '-4:42:45', '1890-01-01T04:48:16Z', '1910-01-10T04:42:45Z', false],
  [26, 'America/Coyhaique', 'SMT', '-4:42:45', '1916-07-01T05:00:00Z', '1918-09-10T04:42:45Z', false],
  [27, 'America/Coyhaique', 'SMT', '-4:42:45', '1919-07-01T04:00:00Z', '1927-09-01T04:42:45Z', false],
  [28, 'America/Grand_Turk', 'KMT', '-5:07:10', '1890-01-01T04:44:32Z', '1912-02-01T05:07:10Z', false],
  [29, 'America/Guayaquil', 'QMT', '-5:14:00', '1890-01-01T05:19:20Z', '1931-01-01T05:14:00Z', false],
  [30, 'America/Havana', 'HMT', '-5:29:36', '1890-01-01T05:29:28Z', '1925-07-19T17:29:36Z', false],
  [31, 'America/Jamaica', 'KMT', '-5:07:10', '1890-01-01T05:07:10Z', '1912-02-01T05:07:10Z', true],
  [32, 'America/Juneau', 'LMT', '-8:57:41', '1867-10-19T00:31:13Z', '1900-08-20T20:57:41Z', false],
  [33, 'America/La_Paz', 'CMT', '-4:32:36', '1890-01-01T04:32:36Z', '1931-10-15T04:32:36Z', true],
  [34, 'America/Lima', 'LMT', '-5:08:36', '1890-01-01T05:08:12Z', '1908-07-28T05:08:36Z', false],
  [35, 'America/Managua', 'MMT', '-5:45:12', '1890-01-01T05:45:08Z', '1934-06-23T05:45:12Z', false],
  [36, 'America/Martinique', 'FFMT', '-4:04:20', '1890-01-01T04:04:20Z', '1911-05-01T04:04:20Z', true],
  [37, 'America/Metlakatla', 'LMT', '-8:46:18', '1867-10-19T00:31:13Z', '1900-08-20T20:46:18Z', false],
  [38, 'America/Montevideo', 'MMT', '-3:44:51', '1908-06-10T03:44:51Z', '1920-05-01T03:44:51Z', true],
  [39, 'America/Nome', 'LMT', '-11:01:38', '1867-10-19T00:31:13Z', '1900-08-20T23:01:38Z', false],
  [40, 'America/Panama', 'CMT', '-5:19:36', '1890-01-01T05:18:08Z', '1908-04-22T05:19:36Z', false],
  [41, 'America/Paramaribo', 'PMT', '-3:40:52', '1911-01-01T03:40:40Z', '1935-01-01T03:40:52Z', false],
  [42, 'America/Paramaribo', 'PMT', '-3:40:36', '1935-01-01T03:40:52Z', '1945-10-01T03:40:36Z', false],
  [43, 'America/Port-au-Prince', 'PPMT', '-4:49:00', '1890-01-01T04:49:20Z', '1917-01-24T16:49:00Z', false],
  [44, 'America/Punta_Arenas', 'SMT', '-4:42:45', '1890-01-01T04:43:40Z', '1910-01-10T04:42:45Z', false],
  [45, 'America/Punta_Arenas', 'SMT', '-4:42:45', '1916-07-01T05:00:00Z', '1918-09-10T04:42:45Z', false],
  [46, 'America/Punta_Arenas', 'SMT', '-4:42:45', '1919-07-01T04:00:00Z', '1927-09-01T04:42:45Z', false],
  [47, 'America/Santiago', 'SMT', '-4:42:45', '1890-01-01T04:42:45Z', '1910-01-10T04:42:45Z', true],
  [48, 'America/Santiago', 'SMT', '-4:42:45', '1916-07-01T05:00:00Z', '1918-09-10T04:42:45Z', true],
  [49, 'America/Santiago', 'SMT', '-4:42:45', '1919-07-01T04:00:00Z', '1927-09-01T04:42:45Z', true],
  [50, 'America/Santo_Domingo', 'SDMT', '-4:40:00', '1890-01-01T04:39:36Z', '1933-04-01T16:40:00Z', false],
  [51, 'America/Sitka', 'LMT', '-9:01:13', '1867-10-19T00:31:13Z', '1900-08-20T21:01:13Z', false],
  [52, 'America/Yakutat', 'LMT', '-9:18:55', '1867-10-19T00:31:13Z', '1900-08-20T21:18:55Z', false],
  [53, 'Asia/Baghdad', 'BMT', '+2:57:36', '1889-12-31T21:02:20Z', '1917-12-31T21:02:24Z', false],
  [54, 'Asia/Bangkok', 'BMT', '+6:42:04', '1879-12-31T17:17:56Z', '1920-03-31T17:17:56Z', true],
  [55, 'Asia/Colombo', 'MMT', '+5:19:32', '1879-12-31T18:40:36Z', '1905-12-31T18:40:28Z', false],
  [56, 'Asia/Dhaka', 'HMT', '+5:53:20', '1889-12-31T17:58:20Z', '1941-09-30T18:06:40Z', false],
  [57, 'Asia/Ho_Chi_Minh', 'PLMT', '+7:06:30', '1906-06-30T16:53:30Z', '1911-04-30T16:53:30Z', true],
  [58, 'Asia/Irkutsk', 'IMT', '+6:57:05', '1879-12-31T17:02:55Z', '1920-01-24T17:02:55Z', true],
  [59, 'Asia/Jakarta', 'BMT', '+7:07:12', '1867-08-09T16:52:48Z', '1923-12-31T16:40:00Z', true],
  [60, 'Asia/Jerusalem', 'JMT', '+2:20:40', '1879-12-31T21:39:06Z', '1917-12-31T21:39:20Z', false],
  [61, 'Asia/Kolkata', 'HMT', '+5:53:20', '1854-06-27T18:06:32Z', '1869-12-31T18:06:40Z', false],
  [62, 'Asia/Kolkata', 'MMT', '+5:21:10', '1869-12-31T18:06:40Z', '1905-12-31T18:38:50Z', false],
  [63, 'Asia/Makassar', 'MMT', '+7:57:36', '1919-12-31T16:02:24Z', '1932-10-31T16:02:24Z', true],
  [64, 'Asia/Manila', 'LMT', '+8:03:52', '1844-12-31T15:56:08Z', '1899-09-06T04:00:00Z', false],
  [65, 'Asia/Pontianak', 'PMT', '+7:17:20', '1908-04-30T16:42:40Z', '1932-10-31T16:42:40Z', true],
  [66, 'Asia/Singapore', 'SMT', '+6:55:25', '1900-12-31T17:04:35Z', '1905-05-31T17:04:35Z', true],
  [67, 'Asia/Tbilisi', 'TBMT', '+2:59:11', '1879-12-31T21:00:49Z', '1924-05-01T21:00:49Z', true],
  [68, 'Asia/Tehran', 'TMT', '+3:25:44', '1915-12-31T20:34:16Z', '1935-06-12T20:34:16Z', true],
  [69, 'Asia/Yangon', 'RMT', '+6:24:47', '1879-12-31T17:35:13Z', '1919-12-31T17:35:13Z', true],
  [70, 'Asia/Yekaterinburg', 'PMT', '+3:45:05', '1916-07-02T19:57:27Z', '1919-07-15T00:14:55Z', false],
  [71, 'Atlantic/Azores', 'HMT', '-1:54:32', '1884-01-01T01:42:40Z', '1912-01-01T02:00:00Z', false],
  [72, 'Atlantic/Madeira', 'FMT', '-1:07:36', '1884-01-01T01:07:36Z', '1912-01-01T01:00:00Z', true],
  [73, 'Atlantic/Stanley', 'SMT', '-3:51:24', '1890-01-01T03:51:24Z', '1912-03-12T03:51:24Z', true],
  [74, 'Europe/Athens', 'AMT', '+1:34:52', '1895-09-13T22:25:08Z', '1916-07-27T22:26:08Z', true],
  [75, 'Europe/Brussels', 'BMT', '+0:17:30', '1879-12-31T23:42:30Z', '1892-05-01T00:00:00Z', true],
  [76, 'Europe/Bucharest', 'BMT', '+1:44:24', '1891-09-30T22:15:36Z', '1931-07-23T22:15:36Z', true],
  [77, 'Europe/Chisinau', 'CMT', '+1:55:00', '1879-12-31T22:04:40Z', '1918-02-14T22:05:00Z', false],
  [78, 'Europe/Chisinau', 'BMT', '+1:44:24', '1918-02-14T22:05:00Z', '1931-07-23T22:15:36Z', false],
  [79, 'Europe/Dublin', 'DMT', '-0:25:21', '1880-08-02T00:25:21Z', '1916-05-21T02:25:21Z', true],
  [80, 'Europe/Helsinki', 'HMT', '+1:39:49', '1878-05-30T22:20:11Z', '1921-04-30T22:20:11Z', true],
  [81, 'Europe/Istanbul', 'IMT', '+1:56:56', '1879-12-31T22:04:08Z', '1910-09-30T22:03:04Z', false],
  [82, 'Europe/Kyiv', 'KMT', '+2:02:04', '1879-12-31T21:57:56Z', '1924-05-01T21:57:56Z', true],
  [83, 'Europe/Lisbon', 'Lisbon MT', '-0:36:45', '1884-01-01T00:36:45Z', '1912-01-01T00:00:00Z', true],
  [84, 'Europe/Minsk', 'MMT', '+1:50:00', '1879-12-31T22:09:44Z', '1924-05-01T22:10:00Z', false],
  [85, 'Europe/Moscow', 'MMT', '+2:30:17', '1879-12-31T21:29:43Z', '1916-07-02T21:29:43Z', true],
  [86, 'Europe/Paris', 'PMT', '+0:09:21', '1891-03-15T23:50:39Z', '1911-03-10T23:50:39Z', true],
  [87, 'Europe/Prague', 'PMT', '+0:57:44', '1849-12-31T23:02:16Z', '1891-09-30T23:02:16Z', true],
  [88, 'Europe/Riga', 'RMT', '+1:36:34', '1879-12-31T22:23:26Z', '1918-04-15T00:23:26Z', true],
  [89, 'Europe/Riga', 'RMT', '+1:36:34', '1918-09-16T00:23:26Z', '1919-04-01T00:23:26Z', true],
  [90, 'Europe/Riga', 'RMT', '+1:36:34', '1919-05-22T00:23:26Z', '1926-05-10T22:23:26Z', true],
  [91, 'Europe/Rome', 'RMT', '+0:49:56', '1866-12-11T23:10:04Z', '1893-10-31T23:00:00Z', true],
  [92, 'Europe/Simferopol', 'SMT', '+2:16:00', '1879-12-31T21:43:36Z', '1924-05-01T21:44:00Z', false],
  [93, 'Europe/Sofia', 'IMT', '+1:56:56', '1879-12-31T22:26:44Z', '1894-11-29T22:03:04Z', false],
  [94, 'Europe/Tallinn', 'TMT', '+1:39:00', '1879-12-31T22:21:00Z', '1918-01-31T22:21:00Z', true],
  [95, 'Europe/Tallinn', 'TMT', '+1:39:00', '1919-06-30T23:00:00Z', '1921-04-30T22:21:00Z', true],
  [96, 'Europe/Vilnius', 'WMT', '+1:24:00', '1879-12-31T22:18:44Z', '1916-12-31T22:36:00Z', false],
  [97, 'Europe/Vilnius', 'KMT', '+1:35:36', '1916-12-31T22:36:00Z', '1919-10-09T22:24:24Z', false],
  [98, 'Europe/Warsaw', 'WMT', '+1:24:00', '1879-12-31T22:36:00Z', '1915-08-04T22:36:00Z', true],
  [99, 'Europe/Zurich', 'BMT', '+0:29:46', '1853-07-15T23:25:52Z', '1894-05-31T23:30:14Z', false],
  [100, 'Indian/Maldives', 'MMT', '+4:54:00', '1879-12-31T19:06:00Z', '1959-12-31T19:06:00Z', true],
  [101, 'Pacific/Apia', 'LMT', '-11:26:56', '1892-07-04T11:26:56Z', '1911-01-01T11:26:56Z', false],
  [102, 'Pacific/Bougainville', 'PMMT', '+9:48:32', '1879-12-31T13:37:44Z', '1894-12-31T14:11:28Z', false],
  [103, 'Pacific/Easter', 'EMT', '-7:17:28', '1890-01-01T07:17:28Z', '1932-09-01T07:17:28Z', true],
  [104, 'Pacific/Guam', 'LMT', '+9:39:00', '1844-12-31T14:21:00Z', '1900-12-31T14:21:00Z', false],
  [105, 'Pacific/Kosrae', 'LMT', '+10:51:56', '1844-12-31T13:08:04Z', '1900-12-31T13:08:04Z', false],
  [106, 'Pacific/Pago_Pago', 'LMT', '-11:22:48', '1892-07-04T11:22:48Z', '1911-01-01T11:22:48Z', false],
  [107, 'Pacific/Palau', 'LMT', '+8:57:56', '1844-12-31T15:02:04Z', '1900-12-31T15:02:04Z', false],
  [108, 'Pacific/Port_Moresby', 'PMMT', '+9:48:32', '1879-12-31T14:11:20Z', '1894-12-31T14:11:28Z', false],
  [109, 'Pacific/Rarotonga', 'LMT', '-10:39:04', '1899-12-25T10:39:04Z', '1952-10-16T10:39:04Z', false],
  // LM-2 (b), fix round 1: mean-time lines that tzdb does not spell xMT, or whose RULES are a rule name. A line with a
  // rule name contributes only its part before the zone's first summer time (the first isdst = 1 instant).
  [110, 'Atlantic/Bermuda', 'BMT', '-4:19:18', '1890-01-01T04:19:18Z', '1917-04-06T04:19:18Z', true],
  [111, 'America/St_Johns', 'NST', '-3:30:52', '1884-01-01T03:30:52Z', '1917-04-08T05:30:52Z', true],
  [112, 'America/Goose_Bay', 'NST', '-3:30:52', '1884-01-01T04:01:40Z', '1918-04-14T05:30:52Z', false],
  [113, 'America/Goose_Bay', 'NST', '-3:30:52', '1919-01-01T03:30:52Z', '1935-03-30T03:30:52Z', false],
  [114, 'Europe/Moscow', 'MMT', '+2:31:19', '1916-07-02T21:29:43Z', '1917-07-01T20:28:41Z', false],
]

const ALIAS_ROWS: readonly (readonly [alias: string, zone: string])[] = [
  ['America/Atka', 'America/Adak'],
  ['America/Buenos_Aires', 'America/Argentina/Buenos_Aires'],
  ['America/Catamarca', 'America/Argentina/Catamarca'],
  ['America/Cordoba', 'America/Argentina/Cordoba'],
  ['America/Jujuy', 'America/Argentina/Jujuy'],
  ['America/Mendoza', 'America/Argentina/Mendoza'],
  ['Asia/Calcutta', 'Asia/Kolkata'],
  ['Asia/Dacca', 'Asia/Dhaka'],
  ['Asia/Istanbul', 'Europe/Istanbul'],
  ['Asia/Rangoon', 'Asia/Yangon'],
  ['Asia/Saigon', 'Asia/Ho_Chi_Minh'],
  ['Asia/Ujung_Pandang', 'Asia/Makassar'],
  ['Canada/Newfoundland', 'America/St_Johns'],
  ['Chile/Continental', 'America/Santiago'],
  ['Chile/EasterIsland', 'Pacific/Easter'],
  ['Cuba', 'America/Havana'],
  ['Eire', 'Europe/Dublin'],
  ['Europe/Bratislava', 'Europe/Prague'],
  ['Europe/Busingen', 'Europe/Zurich'],
  ['Europe/Kiev', 'Europe/Kyiv'],
  ['Europe/Mariehamn', 'Europe/Helsinki'],
  ['Europe/San_Marino', 'Europe/Rome'],
  ['Europe/Uzhgorod', 'Europe/Kyiv'],
  ['Europe/Vatican', 'Europe/Rome'],
  ['Europe/Zaporozhye', 'Europe/Kyiv'],
  ['GB', 'Europe/London'],
  ['GB-Eire', 'Europe/London'],
  ['Iran', 'Asia/Tehran'],
  ['Israel', 'Asia/Jerusalem'],
  ['Jamaica', 'America/Jamaica'],
  ['Pacific/Samoa', 'Pacific/Pago_Pago'],
  ['Poland', 'Europe/Warsaw'],
  ['Portugal', 'Europe/Lisbon'],
  ['Singapore', 'Asia/Singapore'],
  ['Turkey', 'Europe/Istanbul'],
  ['US/Alaska', 'America/Anchorage'],
  ['US/Aleutian', 'America/Adak'],
  ['US/Samoa', 'Pacific/Pago_Pago'],
  ['W-SU', 'Europe/Moscow'],
]

const BACKZONE_GROUPS: readonly (readonly [mainDataZone: string, names: readonly string[]])[] = [
  ['Africa/Abidjan', ['Africa/Accra', 'Africa/Bamako', 'Africa/Banjul', 'Africa/Conakry', 'Africa/Dakar', 'Africa/Freetown', 'Africa/Lome', 'Africa/Nouakchott', 'Africa/Ouagadougou', 'Africa/Timbuktu', 'Atlantic/Reykjavik', 'Atlantic/St_Helena', 'Iceland']],
  ['Africa/Johannesburg', ['Africa/Maseru', 'Africa/Mbabane']],
  ['Africa/Lagos', ['Africa/Bangui', 'Africa/Brazzaville', 'Africa/Douala', 'Africa/Kinshasa', 'Africa/Libreville', 'Africa/Luanda', 'Africa/Malabo', 'Africa/Niamey', 'Africa/Porto-Novo']],
  ['Africa/Maputo', ['Africa/Blantyre', 'Africa/Bujumbura', 'Africa/Gaborone', 'Africa/Harare', 'Africa/Kigali', 'Africa/Lubumbashi', 'Africa/Lusaka']],
  ['Africa/Nairobi', ['Africa/Addis_Ababa', 'Africa/Asmara', 'Africa/Asmera', 'Africa/Dar_es_Salaam', 'Africa/Djibouti', 'Africa/Kampala', 'Africa/Mogadishu', 'Indian/Antananarivo', 'Indian/Comoro', 'Indian/Mayotte']],
  ['America/Argentina/Catamarca', ['America/Argentina/ComodRivadavia']],
  ['America/Argentina/Cordoba', ['America/Rosario']],
  ['America/Iqaluit', ['America/Pangnirtung']],
  ['America/Panama', ['America/Atikokan', 'America/Cayman', 'America/Coral_Harbour', 'EST']],
  ['America/Phoenix', ['America/Creston', 'MST']],
  ['America/Puerto_Rico', ['America/Anguilla', 'America/Antigua', 'America/Aruba', 'America/Blanc-Sablon', 'America/Curacao', 'America/Dominica', 'America/Grenada', 'America/Guadeloupe', 'America/Kralendijk', 'America/Lower_Princes', 'America/Marigot', 'America/Montserrat', 'America/Port_of_Spain', 'America/St_Barthelemy', 'America/St_Kitts', 'America/St_Lucia', 'America/St_Thomas', 'America/St_Vincent', 'America/Tortola', 'America/Virgin']],
  ['America/Tijuana', ['America/Ensenada']],
  ['America/Toronto', ['America/Montreal', 'America/Nassau', 'America/Nipigon', 'America/Thunder_Bay']],
  ['America/Winnipeg', ['America/Rainy_River']],
  ['Asia/Bangkok', ['Asia/Phnom_Penh', 'Asia/Vientiane', 'Indian/Christmas']],
  ['Asia/Dubai', ['Asia/Muscat', 'Indian/Mahe', 'Indian/Reunion']],
  ['Asia/Jerusalem', ['Asia/Tel_Aviv']],
  ['Asia/Kuching', ['Asia/Brunei']],
  ['Asia/Qatar', ['Asia/Bahrain']],
  ['Asia/Riyadh', ['Antarctica/Syowa', 'Asia/Aden', 'Asia/Kuwait']],
  ['Asia/Shanghai', ['Asia/Chongqing', 'Asia/Chungking', 'Asia/Harbin']],
  ['Asia/Singapore', ['Asia/Kuala_Lumpur']],
  ['Asia/Urumqi', ['Asia/Kashgar']],
  ['Asia/Yangon', ['Indian/Cocos']],
  ['Australia/Hobart', ['Australia/Currie']],
  ['Europe/Athens', ['EET']],
  ['Europe/Belgrade', ['Europe/Ljubljana', 'Europe/Sarajevo', 'Europe/Skopje', 'Europe/Zagreb']],
  ['Europe/Berlin', ['Arctic/Longyearbyen', 'Atlantic/Jan_Mayen', 'Europe/Copenhagen', 'Europe/Oslo', 'Europe/Stockholm']],
  ['Europe/Brussels', ['CET', 'Europe/Amsterdam', 'Europe/Luxembourg', 'MET']],
  ['Europe/Chisinau', ['Europe/Tiraspol']],
  ['Europe/Lisbon', ['WET']],
  ['Europe/London', ['Europe/Belfast', 'Europe/Guernsey', 'Europe/Isle_of_Man', 'Europe/Jersey']],
  ['Europe/Paris', ['Europe/Monaco']],
  ['Europe/Zurich', ['Europe/Vaduz']],
  ['Indian/Maldives', ['Indian/Kerguelen']],
  ['Pacific/Auckland', ['Antarctica/McMurdo', 'Antarctica/South_Pole']],
  ['Pacific/Guadalcanal', ['Pacific/Pohnpei', 'Pacific/Ponape']],
  ['Pacific/Guam', ['Pacific/Saipan']],
  ['Pacific/Honolulu', ['HST', 'Pacific/Johnston']],
  ['Pacific/Kanton', ['Pacific/Enderbury']],
  ['Pacific/Pago_Pago', ['Pacific/Midway']],
  ['Pacific/Port_Moresby', ['Antarctica/DumontDUrville', 'Pacific/Chuuk', 'Pacific/Truk', 'Pacific/Yap']],
  ['Pacific/Tarawa', ['Pacific/Funafuti', 'Pacific/Majuro', 'Pacific/Wake', 'Pacific/Wallis']],
]

/** A line of table LM-T1 (astro-core §4.4 LM-2). */
export interface MeanTimeSegment {
  /** Row id `#` of table LM-T1. */
  readonly id: number
  /** Main-data zone id, canonical case. */
  readonly zone: string
  /** `LMT` (a second LMT line), an `xMT` city mean time, or `Lisbon MT` (rows #5, #83). */
  readonly abbr: string
  /** Constant offset of the line, whole seconds east of UTC. */
  readonly offsetSec: number
  /** First UTC instant of the line (ms, inclusive). */
  readonly fromMs: number
  /** First UTC instant after the line (ms, exclusive). */
  readonly untilMs: number
  /** The line's offset equals the zone's first (LMT) line's offset (column "= LMT-line offset"). */
  readonly eqLmtLine: boolean
}

/** Signed `±h:mm:ss` → seconds. */
function offsetSeconds(text: string): number {
  const m = /^([+-])(\d+):(\d\d):(\d\d)$/.exec(text)
  if (m === null) throw new Error(`zoneTables: bad offset ${text}`)
  const s = Number(m[2]) * 3600 + Number(m[3]) * 60 + Number(m[4])
  return m[1] === '-' ? -s : s
}

function utcMs(iso: string): number {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) throw new Error(`zoneTables: bad instant ${iso}`)
  return t
}

/** Table LM-T1 in row order. */
export const SEGMENTS: readonly MeanTimeSegment[] = SEGMENT_ROWS.map(([id, zone, abbr, offset, from, until, eqLmtLine]) => ({
  id,
  zone,
  abbr,
  offsetSec: offsetSeconds(offset),
  fromMs: utcMs(from),
  untilMs: utcMs(until),
  eqLmtLine,
}))

const SEGMENTS_BY_ZONE = new Map<string, MeanTimeSegment[]>()
for (const r of SEGMENTS) {
  const key = r.zone.toLowerCase()
  const list = SEGMENTS_BY_ZONE.get(key)
  if (list === undefined) SEGMENTS_BY_ZONE.set(key, [r])
  else list.push(r)
}

/** The `SEGMENTS` rows of a main-data zone (case-insensitive id), in time order; empty when it has none. */
export function segmentsOf(zone: string): readonly MeanTimeSegment[] {
  return SEGMENTS_BY_ZONE.get(zone.toLowerCase()) ?? []
}

const ALIAS_TARGET = new Map<string, string>(ALIAS_ROWS.map(([alias, zone]) => [alias.toLowerCase(), zone]))

/** `ALIASES` (astro-core §4.4 LM-2): alias → zone, as `[alias, zone]` pairs in the spec's order. */
export const ALIASES: readonly (readonly [alias: string, zone: string])[] = ALIAS_ROWS

/** LM-3 step 2: the `SEGMENTS` zone an id classifies as (its `ALIASES` or `LEGACY_IDS` target, else the id itself). */
export function aliasTarget(zone: string): string {
  return ALIAS_TARGET.get(zone.toLowerCase()) ?? zone
}

/** A verified legal mean time (astro-core §4.4 LM-6). The texts are those of the LM-8 item 3 message. */
export interface LegalMeanTime {
  readonly id: LegalMeanTimeId
  /** `SEGMENTS` row ids the legal time covers. */
  readonly rows: readonly number[]
  readonly name: string
  readonly territory: string
  readonly start: string
  readonly end: string
  readonly act: string
}

/**
 * `LEGAL` (astro-core §4.4 LM-6; decision D10). Sources (§4.4 table): FR-1891 = loi du 14 mars 1891 (heure légale =
 * temps moyen de Paris, France and Algeria), ended by FR-1911 = loi du 9 mars 1911 and its arrêté (night of 10–11
 * March 1911); IE-1880 = Statutes (Definition of Time) Act 1880 (43 & 44 Vict. c. 9, s. 1: "in the case of Ireland,
 * Dublin mean time"), royal assent 1880-08-02, legal DMT ended 1916-10-01 (TZ-EU). Every other row is gated or
 * unlisted (LM-6, LM-9).
 */
export const LEGAL: readonly LegalMeanTime[] = [
  {
    id: 'FR-1891',
    rows: [86, 1],
    name: 'Paris Mean Time',
    territory: 'France and Algeria',
    start: '1891-03-16',
    end: '1911-03-11',
    act: 'law of 14 March 1891',
  },
  {
    id: 'IE-1880',
    rows: [79],
    name: 'Dublin Mean Time',
    territory: 'Ireland',
    start: '1880-08-02',
    end: '1916-10-01',
    act: 'Statutes (Definition of Time) Act 1880',
  },
]

const LEGAL_BY_ROW = new Map<number, LegalMeanTime>(LEGAL.flatMap((l) => l.rows.map((id) => [id, l] as const)))

/** The `LEGAL` entry covering a `SEGMENTS` row, or null. */
export function legalMeanTimeOf(row: MeanTimeSegment): LegalMeanTime | null {
  return LEGAL_BY_ROW.get(row.id) ?? null
}

/** A backzone name of table ZR-T1 with the main-data zone the runtime resolves it to. */
export interface BackzoneName {
  /** The name as TZ-BZ spells it. */
  readonly name: string
  readonly mainDataZone: string
}

/** Table ZR-T1 (astro-core §4.7 ZR-2): the 135 backzone names, grouped as in the spec. */
export const BACKZONE: readonly BackzoneName[] = BACKZONE_GROUPS.flatMap(([mainDataZone, names]) => names.map((name) => ({ name, mainDataZone })))

const BACKZONE_BY_NAME = new Map<string, BackzoneName>(BACKZONE.map((b) => [b.name.toLowerCase(), b]))

/** The ZR-T1 entry of a zone id (case-insensitive), or null when the id is not a backzone name. */
export function backzoneOf(zone: string): BackzoneName | null {
  return BACKZONE_BY_NAME.get(zone.toLowerCase()) ?? null
}

/**
 * `LEGACY_IDS` (astro-core §4.4 LM-1, fix round 1): the three-letter ids that ICU accepts besides the tzdb names (from
 * the JDK's legacy table), with the main-data zone ICU 78 resolves each to. They are not tzdb names, so the tzdb tables
 * know them only through this map; LM-3 step 2 and the §4.5 India check read them as their target. test/core/time.test.ts
 * checks that each id is valid at runtime and has its target's offset at every `hasLmtLine` sample.
 */
const LEGACY_ROWS: readonly (readonly [id: string, zone: string])[] = [
  ['ACT', 'Australia/Darwin'],
  ['AET', 'Australia/Sydney'],
  ['AGT', 'America/Argentina/Buenos_Aires'],
  ['ART', 'Africa/Cairo'],
  ['AST', 'America/Anchorage'],
  ['BET', 'America/Sao_Paulo'],
  ['BST', 'Asia/Dhaka'],
  ['CAT', 'Africa/Maputo'],
  ['CNT', 'America/St_Johns'],
  ['CST', 'America/Chicago'],
  ['CTT', 'Asia/Shanghai'],
  ['EAT', 'Africa/Nairobi'],
  ['ECT', 'Europe/Paris'],
  ['IET', 'America/Indiana/Indianapolis'],
  ['IST', 'Asia/Kolkata'],
  ['JST', 'Asia/Tokyo'],
  ['MIT', 'Pacific/Apia'],
  ['NET', 'Asia/Yerevan'],
  ['NST', 'Pacific/Auckland'],
  ['PLT', 'Asia/Karachi'],
  ['PNT', 'America/Phoenix'],
  ['PRT', 'America/Puerto_Rico'],
  ['PST', 'America/Los_Angeles'],
  ['SST', 'Pacific/Guadalcanal'],
  ['VST', 'Asia/Ho_Chi_Minh'],
]

/** `LEGACY_IDS` as `[id, zone]` pairs. */
export const LEGACY_IDS: readonly (readonly [id: string, zone: string])[] = LEGACY_ROWS

for (const [id, zone] of LEGACY_ROWS) ALIAS_TARGET.set(id.toLowerCase(), zone)

/**
 * The canonical main-data zone of an id (case-insensitive): a backzone name's runtime zone (§4.7 ZR-T1), an `ALIASES`
 * or `LEGACY_IDS` target, else the id itself. Used where a rule is about the clock the runtime gives (LM-10, §4.5).
 */
export function runtimeZoneOf(zone: string): string {
  return backzoneOf(zone)?.mainDataZone ?? aliasTarget(zone)
}

/**
 * `NO_LOCAL_TIME` (astro-core §4.4 LM-3, fix round 1): the main-data zones whose first line is FORMAT `-00` ("local
 * time unknown", offset 0) rather than `LMT`, with the end of that line (UTC; TZ-MAIN, zdump -v). Factory is left out.
 */
const NO_LOCAL_TIME_ROWS: readonly (readonly [zone: string, until: string])[] = [
  ['America/Cambridge_Bay', '1920-01-01T00:00:00Z'],
  ['America/Inuvik', '1953-01-01T00:00:00Z'],
  ['America/Iqaluit', '1942-08-01T00:00:00Z'],
  ['America/Rankin_Inlet', '1957-01-01T00:00:00Z'],
  ['America/Resolute', '1947-08-31T00:00:00Z'],
  ['Antarctica/Casey', '1969-01-01T00:00:00Z'],
  ['Antarctica/Davis', '1957-01-13T00:00:00Z'],
  ['Antarctica/Macquarie', '1899-11-01T00:00:00Z'],
  ['Antarctica/Mawson', '1954-02-13T00:00:00Z'],
  ['Antarctica/Palmer', '1965-01-01T00:00:00Z'],
  ['Antarctica/Rothera', '1976-12-01T00:00:00Z'],
  ['Antarctica/Troll', '2005-02-12T00:00:00Z'],
  ['Antarctica/Vostok', '1957-12-16T00:00:00Z'],
  ['Pacific/Kanton', '1937-08-31T00:00:00Z'],
]

/** `NO_LOCAL_TIME` as `[zone, until]` pairs. */
export const NO_LOCAL_TIME: readonly (readonly [zone: string, until: string])[] = NO_LOCAL_TIME_ROWS

const NO_LOCAL_TIME_UNTIL = new Map<string, number>(NO_LOCAL_TIME_ROWS.map(([zone, until]) => [zone.toLowerCase(), utcMs(until)]))

/** The end (UTC ms) of a main-data zone's `-00` first line (case-insensitive id), or null when it has none. */
export function noLocalTimeUntil(zone: string): number | null {
  return NO_LOCAL_TIME_UNTIL.get(zone.toLowerCase()) ?? null
}

/** A longitude/latitude pair in degrees (east, north). */
export type LonLat = readonly [lon: number, lat: number]

/** A territory of astro-core §4.4 LM-10: a part of a zone's area whose legal time was not the zone's. */
export interface Territory {
  readonly id: TerritoryId
  readonly name: string
  /** The main-data zone it concerns (matched with `runtimeZoneOf`). */
  readonly zone: string
  /** The rule's period, UTC ms, half-open. */
  readonly fromMs: number
  readonly untilMs: number
  /** The `LEGAL` entry that did not apply inside the territory, or null. */
  readonly excludes: LegalMeanTimeId | null
  /**
   * When the territory's own legal time began (LM-10 table `From`); before it the note says what did not apply:
   * `Date.UTC` of the statutory date, whose 00:00 at each birthplace's own mean time began it (`legalFromAt`,
   * src/engine/time/lmt.ts). Neither law names an hour. Alsace-Moselle (LM-9 item 9, 2026-12-08): RG-1893 is in force
   * "with 1 April 1893", and tzdb reads it as 00:00 of the clock it replaced (`Zone Europe/Berlin 0:53:28 - LMT 1893
   * Apr`, `zdump -v`: 23:06:31 UT = 23:59:59 LMT, then 23:06:32 UT = 00:06:32 CET; Europe/Kaliningrad `1:22:00 - LMT
   * 1893 Apr` likewise), and inside the territory that clock was the birthplace's own mean time. Ireland (orchestrator
   * ruling R8, 2026-12-08): IE-1880 from 1880-08-02, which TZ-BZ reads at each city's own mean time (`Zone Europe/Dublin
   * -0:25:21 - LMT 1880 Aug 2`, `Zone Europe/Belfast -0:23:40 - LMT 1880 Aug 2`). Before: 00:00 CET (1893-03-31T23:00Z)
   * for every Alsace-Moselle birthplace, and 00:00 Dublin mean time (1880-08-02T00:25:21Z) for all of Ireland.
   */
  readonly legalFromMs: number
  /**
   * LM-3 step 6 (fix round 2): inside the territory, from `fromMs` to `legalFromMs`, the zone's line (name and offset as
   * TZ-MAIN gives them; read only where the runtime gives that offset) is not the clock there and the birthplace kept
   * its own mean time (the LMT era). Null when the zone's own lines decide (Alsace-Moselle: Paris LMT, then PMT
   * excluded by `excludes`).
   */
  readonly preLegalLmt: { readonly abbr: string; readonly offsetSec: number } | null
  /** `german`: 60 + max(0, off(Europe/Berlin) − 60) min (CET, German summer time); `zone`: off(legalZone). */
  readonly legalRule: 'german' | 'zone'
  readonly legalZone: string
  /**
   * LM-10 "The legal clock across `Until`" (fix round 6): the period ends at a change of the territory's clocks, which
   * then went on with the zone's own time, so the legal clock `g` is read on past `untilMs` (Ireland: Europe/Dublin
   * went from IST to GMT at 1916-10-01T02:25:21Z and kept GMT). False when the period ends at another date
   * (Alsace-Moselle: the Armistice; when its clocks went to French time is not known).
   */
  readonly legalPastUntil: boolean
  /** Closed ring (first vertex not repeated), lon/lat degrees. */
  readonly ring: readonly LonLat[]
  /** The border with the zone's other part, for the uncertainty band; null when the territory has none on land. */
  readonly border: readonly LonLat[] | null
  /** Half-width of the band around `border`, km. */
  readonly bandKm: number
  /** Message texts (astro-core §4.4 LM-10). */
  readonly legalSentence: string
  readonly legalTimeName: string
  readonly zoneTimeName: string
  readonly preLegalSentence: string | null
}

/**
 * Alsace-Moselle's border with France, 1871–1918, as the present-day boundary of the departments Moselle (57), Bas-Rhin
 * (67) and Haut-Rhin (68) with Meurthe-et-Moselle, Vosges and Territoire de Belfort, from Luxembourg to Switzerland.
 * Derived from OpenStreetMap boundary relations 51854 (Moselle), 7415 (Bas-Rhin) and 7403 (Haut-Rhin), simplified; data
 * © OpenStreetMap contributors, available under the Open Database License 1.0 (https://www.openstreetmap.org/copyright).
 * The 1871 frontier and these boundaries differ in a few places by up to about 2 km (astro-core §4.4 LM-10, §11), hence
 * the band.
 */
const ALSACE_MOSELLE_BORDER: readonly LonLat[] = [
    [5.8918479, 49.4956979], [5.8976288, 49.4805851], [5.9412835, 49.4757003], [5.9303373, 49.4466022],
    [5.9423259, 49.4301678], [5.9109225, 49.4074868], [5.93302, 49.3960292], [5.9247968, 49.3730868],
    [5.978557, 49.344685], [5.940944, 49.335758], [5.985361, 49.30475], [6.0056168, 49.3108001],
    [6.0054698, 49.2571055], [6.032717, 49.2508], [6.0289607, 49.2295137], [5.9781759, 49.1949064],
    [6.0329432, 49.1656753], [5.9814918, 49.14446], [6.0049906, 49.1140785], [5.9312345, 49.1093411],
    [5.9245677, 49.0918352], [5.9576318, 49.0477303], [6.0151043, 49.0372672], [6.0445469, 49.0139779],
    [6.0449142, 48.9831039], [6.0309668, 48.9846314], [6.0462786, 48.976358], [6.073056, 48.9812792],
    [6.0816461, 48.9630556], [6.1164359, 48.9681788], [6.1322456, 48.9345921], [6.1725756, 48.94419],
    [6.3112522, 48.9210487], [6.3280908, 48.899953], [6.2973467, 48.8821422], [6.3123497, 48.8651283],
    [6.2840589, 48.8463735], [6.339577, 48.833582], [6.301079, 48.823976], [6.3317251, 48.8233713],
    [6.3575025, 48.8106486], [6.3455768, 48.8040455], [6.357346, 48.7791763], [6.4332319, 48.7892324],
    [6.4533497, 48.7658699], [6.488463, 48.766394], [6.5053637, 48.7473708], [6.5625242, 48.7564177],
    [6.5990458, 48.7156964], [6.665075, 48.7037055], [6.6767852, 48.6889922], [6.668201, 48.6673692],
    [6.6856549, 48.6857325], [6.7274843, 48.6641485], [6.7596754, 48.6700468], [6.7827787, 48.6427017],
    [6.8049787, 48.6475932], [6.8353193, 48.6437086], [6.8533715, 48.6211939], [6.9105743, 48.6203809],
    [6.9303221, 48.6355762], [6.9504248, 48.610967], [7.0096095, 48.6120859], [7.0168436, 48.6045508],
    [6.9933584, 48.5935588], [7.0344126, 48.5802431], [7.0534575, 48.5516711], [7.0836561, 48.5454739],
    [7.0561518, 48.5394089], [7.0645089, 48.5234185], [7.1201509, 48.5151093], [7.1359178, 48.4979628],
    [7.0906403, 48.5036554], [7.118939, 48.4744041], [7.0853716, 48.3980203], [7.1093211, 48.378721],
    [7.0760085, 48.3527223], [7.1185582, 48.3333417], [7.1838848, 48.3391728], [7.1776452, 48.3251424],
    [7.1983663, 48.3102622], [7.172633, 48.2972833], [7.0594867, 48.1451364], [7.0842172, 48.1294638],
    [7.0767286, 48.1086676], [7.0297861, 48.0718579], [7.0016515, 48.021952], [6.9432033, 47.9989666],
    [6.9120453, 47.9184728], [6.9291324, 47.9100603], [6.8963714, 47.8904506], [6.9196426, 47.8492697],
    [6.8413178, 47.8193624], [6.8672535, 47.7831595], [6.9406155, 47.7715351], [7.0378086, 47.7216684],
    [7.026314, 47.7008235], [7.0461274, 47.6715348], [7.0393632, 47.6503055], [7.0174381, 47.6498117],
    [7.0055032, 47.601852], [7.0198846, 47.5886007], [7.0809564, 47.596253], [7.1058742, 47.5515915],
    [7.1432754, 47.5246799], [7.1302577, 47.5029465],
]

/** Ireland (the island, Rathlin and the coastal islands), against Great Britain and the Isle of Man: a sea boundary. */
const IRELAND_RING: readonly LonLat[] = [
  [-11, 51.2], [-5.7, 51.2], [-5.7, 53.9], [-5.3, 54.2], [-5.35, 54.8], [-5.9, 55.15], [-6.3, 55.45], [-11, 55.45],
]

/**
 * `TERRITORIES` (astro-core §4.4 LM-10). Sources: the Treaty of Frankfurt (1871-05-10) and the Armistice of
 * 1918-11-11 (Treaty of Versailles art. 51: restored "as from the date of the Armistice"); the Reich law of 12 March
 * 1893 on the unit of time (RGBl. 1893 S. 93: legal time = mean solar time of 15° E, from 1 April 1893); for Ireland
 * IE-1880 (LM-6), and (fix round 2) TZ-MAIN 2026f `Zone Europe/Dublin -0:25:21 - LMT 1880 Aug 2` with TZ-BZ 2026f
 * `Zone Europe/Belfast -0:23:40 - LMT 1880 Aug 2`: Irish places kept local mean time until the Act, so inside Ireland
 * Europe/London's GMT line (from its LMT-line end, 1847-12-01 00:00 LMT = 00:01:15Z) is read as the LMT era. TZ-EU
 * 2026f: "we condense this complicated story into a single transition date for London, namely 1847-12-01. We don't
 * know as much about Dublin, so we use 1880-08-02, the legal transition time." The Alsace ring closes the border line
 * east of the Rhine; only Europe/Paris births are tested against it.
 */
export const TERRITORIES: readonly Territory[] = [
  {
    id: 'ALSACE-MOSELLE',
    name: 'Alsace-Moselle',
    zone: 'Europe/Paris',
    fromMs: utcMs('1871-05-10T00:00:00Z'),
    untilMs: utcMs('1918-11-11T11:00:00Z'),
    excludes: 'FR-1891',
    legalFromMs: utcMs('1893-04-01T00:00:00Z'),
    preLegalLmt: null,
    legalRule: 'german',
    legalZone: 'Europe/Berlin',
    legalPastUntil: false,
    ring: [...ALSACE_MOSELLE_BORDER, [7.1302577, 47.0], [9.5, 47.0], [9.5, 50.5], [5.8918479, 50.5]],
    border: ALSACE_MOSELLE_BORDER,
    bandKm: 3,
    legalSentence:
      'Alsace-Moselle was part of the German Empire from 1871-05-10 to 1918-11-11, and from 1893-04-01 its legal time was German time (Reich law of 12 March 1893; summer time 1916–1918)',
    legalTimeName: 'German time',
    zoneTimeName: "France's time",
    preLegalSentence:
      'Alsace-Moselle was part of the German Empire from 1871-05-10 to 1918-11-11: Paris Mean Time, the legal time of France from 1891-03-16 (law of 14 March 1891), did not apply there, and German legal time began only on 1893-04-01.',
  },
  {
    id: 'IRELAND',
    name: 'Ireland',
    zone: 'Europe/London',
    fromMs: utcMs('1847-12-01T00:01:15Z'),
    untilMs: utcMs('1916-10-01T02:25:21Z'),
    excludes: null,
    legalFromMs: utcMs('1880-08-02T00:00:00Z'),
    // TZ-MAIN: Europe/London "0:00 GB-Eire %s" from 1847-12-01, GMT (offset 0) until its first summer time, 1916-05-21
    preLegalLmt: { abbr: 'GMT', offsetSec: 0 },
    legalRule: 'zone',
    legalZone: 'Europe/Dublin',
    // TZ-MAIN zdump -v Europe/Dublin: "Sun Oct  1 02:25:20 1916 UT = Sun Oct  1 02:59:59 1916 IST", then "02:25:21 UT =
    // 02:25:21 GMT"; the line after it is "0:00 GB-Eire %s", Great Britain's rules
    legalPastUntil: true,
    ring: IRELAND_RING,
    border: null,
    bandKm: 0,
    legalSentence:
      "Ireland's legal time from 1880-08-02 to 1916-10-01 was Dublin Mean Time (Statutes (Definition of Time) Act 1880; summer time from 1916-05-21)",
    legalTimeName: 'Dublin time',
    zoneTimeName: "Great Britain's time",
    preLegalSentence:
      "Until 1880-08-02 Irish places kept local mean time (tzdb: Europe/Dublin, backzone Europe/Belfast), then Dublin Mean Time, the legal time of Ireland from that day (Statutes (Definition of Time) Act 1880); the zone's Greenwich Mean Time (Great Britain's time from 1847-12-01) was not kept there.",
  },
]

/**
 * astro-core §4.4 LM-10 "Every Irish birthplace" (orchestrator ruling R8 read for every Irish birthplace, 2026-12-08):
 * `SEGMENTS` rows that start a territory's legal mean time in a zone of its own, read inside the territory's ring from
 * the territory's `From` at the birthplace (`legalFromAt`, src/engine/time/lmt.ts) instead of the row's tabulated start.
 * Row #79, Europe/Dublin's DMT (IE-1880), starts in TZ-MAIN at 1880-08-02T00:25:21Z, Dublin's own mean midnight
 * (`Zone Europe/Dublin -0:25:21 - LMT 1880 Aug 2`); inside Ireland it starts at 00:00 of 1880-08-02 at each birthplace's
 * mean time, as `IRELAND`'s legal time does under Europe/London, and the zone's LMT line goes on until then.
 */
const ROW_STARTS_AT_BIRTHPLACE: readonly (readonly [rowId: number, territory: TerritoryId])[] = [[79, 'IRELAND']]

/** The territory whose `From` starts a `SEGMENTS` row inside its ring (`ROW_STARTS_AT_BIRTHPLACE`), or null. */
export function rowStartTerritory(rowId: number): Territory | null {
  const id = ROW_STARTS_AT_BIRTHPLACE.find(([row]) => row === rowId)?.[1]
  return id === undefined ? null : (TERRITORIES.find((t) => t.id === id) ?? null)
}

/**
 * `BACKZONE_LEGAL` (astro-core §4.7 ZR-2, fix round 1): a backzone name whose TZ-BZ history is a legal time the runtime
 * does not give it. Europe/Stockholm: Swedish Time SET +1:00:14 (TZ-BZ "1:00:14 - SET 1900 Jan 1"; law SFS 1878:14 of
 * 1878-05-31, in force 1879-01-01), from 1879-01-01 00:00 LMT (+1:12:12) to 1900-01-01 00:00 SET.
 */
export interface BackzoneLegal {
  readonly zone: string
  readonly abbr: string
  readonly name: string
  readonly offsetSec: number
  readonly fromMs: number
  readonly untilMs: number
  readonly territory: string
  readonly start: string
  readonly end: string
  readonly act: string
}

export const BACKZONE_LEGAL: readonly BackzoneLegal[] = [
  {
    zone: 'Europe/Stockholm',
    abbr: 'SET',
    name: 'Swedish Time',
    offsetSec: offsetSeconds('+1:00:14'),
    fromMs: utcMs('1878-12-31T22:47:48Z'),
    untilMs: utcMs('1899-12-31T22:59:46Z'),
    territory: 'Sweden',
    start: '1879-01-01',
    end: '1900-01-01',
    act: 'law SFS 1878:14',
  },
]

/** The `BACKZONE_LEGAL` entry of a zone id (case-insensitive) in force at `u`, or null. */
export function backzoneLegalAt(zone: string, u: number): BackzoneLegal | null {
  const key = zone.toLowerCase()
  return BACKZONE_LEGAL.find((b) => b.zone.toLowerCase() === key && b.fromMs <= u && u < b.untilMs) ?? null
}

/**
 * astro-core §4.7 ZR-2 (fix round 4): the `BACKZONE_LEGAL` entry of a zone id whose clock read the wall time `wall`
 * (ms of the wall clock read as UTC), i.e. whose bounds hold `wall − offset`, or null.
 */
export function backzoneLegalAtWall(zone: string, wall: number): BackzoneLegal | null {
  const key = zone.toLowerCase()
  return BACKZONE_LEGAL.find((b) => b.zone.toLowerCase() === key && b.fromMs <= wall - b.offsetSec * 1000 && wall - b.offsetSec * 1000 < b.untilMs) ?? null
}

/** A backzone name that is a fixed standard time (astro-core §4.7 ZR-2 `BACKZONE_STANDARD`, fix round 3). */
export interface BackzoneStandard {
  /** The TZ-BZ name (canonical case). */
  readonly name: string
  /** The standard offset, seconds east of UTC. */
  readonly stdSec: number
  /** UTC intervals (ms, half-open) in which the name's TZ-BZ rules add 1:00 of summer time, up to `untilMs`. */
  readonly summer: readonly (readonly [fromMs: number, untilMs: number])[]
  /** ZR-2's message words for that summer time, e.g. ['Central European summer time', 'in 1916–1918 and 1940–1945']; null: none. */
  readonly summerText: readonly [name: string, years: string] | null
  /**
   * ZR-2's bound `E` (UTC ms): the notice is raised before it. 1970-01-01T00:00Z, except where the runtime's history of
   * the name differs from TZ-BZ's after 1970 (fix round 4): WET until 1996-03-31T01:00Z, EET until 1980-09-28T01:00Z.
   */
  readonly untilMs: number
}

/**
 * C-Eur summer time before 1970: `zdump -v` of TZ-BZ 2026f `Zone CET 1:00 C-Eur CE%sT` compiled with zic (MET's dump is
 * the same), the first instant of each CEST line and of the CET line that ends it.
 */
const C_EUR_SUMMER_ROWS: readonly (readonly [from: string, until: string])[] = [
  ['1916-04-30T22:00:00Z', '1916-09-30T23:00:00Z'],
  ['1917-04-16T01:00:00Z', '1917-09-17T01:00:00Z'],
  ['1918-04-15T01:00:00Z', '1918-09-16T01:00:00Z'],
  ['1940-04-01T01:00:00Z', '1942-11-02T01:00:00Z'],
  ['1943-03-29T01:00:00Z', '1943-10-04T01:00:00Z'],
  ['1944-04-03T01:00:00Z', '1944-10-02T01:00:00Z'],
  ['1945-04-02T01:00:00Z', '1945-09-16T01:00:00Z'],
]
const C_EUR_SUMMER: readonly (readonly [fromMs: number, untilMs: number])[] = C_EUR_SUMMER_ROWS.map(([from, until]) => [utcMs(from), utcMs(until)] as const)
const C_EUR_TEXT = ['Central European summer time', 'in 1916–1918 and 1940–1945'] as const

/**
 * EU summer time 1977–1996 (fix round 4): `zdump -v` of TZ-BZ 2026f `Zone WET 0:00 EU WE%sT` and `Zone EET 2:00 EU
 * EE%sT` compiled with zic (the same UTC instants for both, the EU rules being at 01:00u), the first instant of each
 * summer line and of the standard line that ends it. Later years are never read: the notice ends at `untilMs`.
 */
const EU_SUMMER_ROWS: readonly (readonly [from: string, until: string])[] = [
  ['1977-04-03', '1977-09-25'], ['1978-04-02', '1978-10-01'], ['1979-04-01', '1979-09-30'], ['1980-04-06', '1980-09-28'],
  ['1981-03-29', '1981-09-27'], ['1982-03-28', '1982-09-26'], ['1983-03-27', '1983-09-25'], ['1984-03-25', '1984-09-30'],
  ['1985-03-31', '1985-09-29'], ['1986-03-30', '1986-09-28'], ['1987-03-29', '1987-09-27'], ['1988-03-27', '1988-09-25'],
  ['1989-03-26', '1989-09-24'], ['1990-03-25', '1990-09-30'], ['1991-03-31', '1991-09-29'], ['1992-03-29', '1992-09-27'],
  ['1993-03-28', '1993-09-26'], ['1994-03-27', '1994-09-25'], ['1995-03-26', '1995-09-24'], ['1996-03-31', '1996-10-27'],
]
const EU_SUMMER: readonly (readonly [fromMs: number, untilMs: number])[] = EU_SUMMER_ROWS.map(
  ([from, until]) => [utcMs(`${from}T01:00:00Z`), utcMs(`${until}T01:00:00Z`)] as const,
)
const EU_TEXT = ['European summer time', 'from 1977'] as const

/** 1970-01-01T00:00:00Z (ZR-2's bound for every backzone name except WET and EET). */
export const EPOCH_1970 = 0

/**
 * `BACKZONE_STANDARD` (astro-core §4.7 ZR-2, fix round 3). TZ-BZ 2026f: "The following zones pretend that standard time
 * extends backward indefinitely into the past, and so are ahistorical": `Zone EST -5:00 - EST`, `Zone MST -7:00 - MST`,
 * `Zone WET 0:00 EU WE%sT`, `Zone EET 2:00 EU EE%sT` (the EU rules begin in 1977), `Zone CET 1:00 C-Eur CE%sT`,
 * `Zone MET 1:00 C-Eur ME%sT`. HST (`-10:00 - HST`) is left out: Hawaii kept −10:30 until 1947-06-08 (TZ-MAIN
 * Pacific/Honolulu), so TZ-BZ's −10:00 before then is not what a record marked HST used.
 * `untilMs` (fix round 4): TZ-BZ's "agree with the ahistorical zones since 1970" holds for EST, MST, CET and MET, not
 * for WET and EET. zdump -v of TZ-BZ's WET and EET (zic) against the runtime's Intl offsets of the same names (Node
 * 25.8.1 tz 2026a and Electron 45.6.1 tz 2026e, the same transitions), 1970–2030: WET (Lisbon) differs by 30 s or more
 * in 20 intervals, the last ending 1996-03-31T01:00Z (Portugal on CET 1992–1996); EET (Athens) in 10, the last ending
 * 1980-09-28T01:00Z; the other four in none.
 */
export const BACKZONE_STANDARD: readonly BackzoneStandard[] = [
  { name: 'EST', stdSec: -5 * 3600, summer: [], summerText: null, untilMs: EPOCH_1970 },
  { name: 'MST', stdSec: -7 * 3600, summer: [], summerText: null, untilMs: EPOCH_1970 },
  { name: 'WET', stdSec: 0, summer: EU_SUMMER, summerText: EU_TEXT, untilMs: utcMs('1996-03-31T01:00:00Z') },
  { name: 'EET', stdSec: 2 * 3600, summer: EU_SUMMER, summerText: EU_TEXT, untilMs: utcMs('1980-09-28T01:00:00Z') },
  { name: 'CET', stdSec: 3600, summer: C_EUR_SUMMER, summerText: C_EUR_TEXT, untilMs: EPOCH_1970 },
  { name: 'MET', stdSec: 3600, summer: C_EUR_SUMMER, summerText: C_EUR_TEXT, untilMs: EPOCH_1970 },
]

/** The `BACKZONE_STANDARD` entry of a zone id (case-insensitive), or null. */
export function backzoneStandardOf(zone: string): BackzoneStandard | null {
  const key = zone.toLowerCase()
  return BACKZONE_STANDARD.find((b) => b.name.toLowerCase() === key) ?? null
}

/**
 * astro-core §4.7 ZR-2's bound `E` of a zone id and the date its message names ("Before <since> …"): the
 * `BACKZONE_STANDARD` entry's `untilMs` (WET, EET), else 1970-01-01T00:00Z. The one definition: the clock-time notice
 * (`resolve.ts`) and the iṣṭakāla notice (§4.1.1 IK-8, `timeInput.ts`) both read it (before, each computed it).
 */
export function historicalZoneBound(zone: string): { bound: number; since: string } {
  const bound = backzoneStandardOf(zone)?.untilMs ?? EPOCH_1970
  return { bound, since: bound === EPOCH_1970 ? '1970' : new Date(bound).toISOString().slice(0, 10) }
}

/** The entry's TZ-BZ offset at the UTC instant `u` (minutes east): the standard offset, plus 1:00 in summer time. */
export function backzoneStandardOffset(entry: BackzoneStandard, u: number): number {
  const summer = entry.summer.some(([from, until]) => from <= u && u < until)
  return entry.stdSec / 60 + (summer ? 60 : 0)
}

/** The `LEGACY_IDS` row of an id (case-insensitive; astro-core §4.7 ZR-6), or null. */
export function legacyIdOf(zone: string): { readonly id: string; readonly zone: string } | null {
  const key = zone.toLowerCase()
  const row = LEGACY_ROWS.find(([id]) => id.toLowerCase() === key)
  return row === undefined ? null : { id: row[0], zone: row[1] }
}
