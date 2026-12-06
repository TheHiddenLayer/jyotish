/**
 * Birth pañcāṅga block (display §8.3): a definition list in Drik order, end times "upto HH:MM[, Mon DD]".
 */
import { formatDms, formatGhati, formatPanchangaTime } from '@shared/format'
import type { ChartResult, DisplaySettings } from '@shared/types'
import { karanaLabel, masaLabel, nakshatraName, SAMVATSARA_NAMES, signName, tithiLabel, varaLabel, weekdayEnglish, yogaLabel } from '../model/names'
import { civilDate, wallParts, type ZoneSpec } from '../model/time'
import { useApp } from '../state'
import { Graha, Nm } from './ui'

export function panchangaTimeFormatter(zone: ZoneSpec, panchangaDay: string, d: DisplaySettings, seconds = false): (jd: number | null) => string {
  return (jd) => (jd === null ? '—' : formatPanchangaTime(wallParts(jd, zone), panchangaDay, d.format.pastMidnight, { clock: d.format.clock, numerals: d.format.numerals, showSeconds: seconds }))
}

export function PanchangaBlock({ chart, zone }: { chart: ChartResult; zone: ZoneSpec }): React.JSX.Element {
  const { display, mode, calc } = useApp()
  const p = chart.panchanga
  const day = civilDate(p.sun.sunrise ?? chart.time.jdUt, zone)
  const t = panchangaTimeFormatter(zone, day, display)
  const ts = panchangaTimeFormatter(zone, day, display, true)
  const upto = (jd: number): React.JSX.Element => <span className="upto">upto {t(jd)}</span>
  const tithi1 = p.tithi.index + 1
  const masaShow = calc.panchanga.masa.display
  const ishta = p.sun.sunrise !== null ? formatGhati((chart.time.jdUt - p.sun.sunrise) * 86400, display.format.numerals) : null
  return (
    <dl className="panchanga-dl">
      <dt>
        <Nm mode="iast">Vāra</Nm>
      </dt>
      <dd>
        {p.vara ? (
          <>
            <Nm>{varaLabel(p.vara.index, mode)}</Nm> <Graha code={p.vara.lord} full={false} />
            {p.vara.differsFromCivil && <span className="muted"> (civil: {weekdayEnglish(p.vara.civilWeekday)})</span>}
          </>
        ) : (
          <span className="muted">undefined (no sunrise)</span>
        )}
      </dd>
      <dt>
        <Nm mode="iast">Tithi</Nm>
      </dt>
      <dd>
        <Nm>{tithiLabel(tithi1, mode)}</Nm> {upto(p.tithi.end)}
      </dd>
      <dt>
        <Nm mode="iast">Nakṣatra</Nm>
      </dt>
      <dd>
        <Nm>{nakshatraName(p.nakshatra.index, display)}</Nm> {p.nakshatra.pada} <Graha code={p.nakshatra.lord} full={false} /> {upto(p.nakshatra.end)}
      </dd>
      <dt>
        <Nm mode="iast">Yoga</Nm>
      </dt>
      <dd>
        <Nm>{yogaLabel(p.yoga.index, mode)}</Nm> {upto(p.yoga.end)}
      </dd>
      <dt>
        <Nm mode="iast">Karaṇa</Nm>
      </dt>
      <dd>
        <Nm>{karanaLabel(p.karana.name, mode)}</Nm> {upto(p.karana.end)}
      </dd>
      <dt>Sunrise / Sunset</dt>
      <dd className="num">
        {ts(p.sun.sunrise)} / {ts(p.sun.sunset)}
      </dd>
      <dt>
        <Nm mode="iast">Candra / Sūrya rāśi</Nm>
      </dt>
      <dd>
        <Nm>{signName(p.moonSign, mode)}</Nm> / <Nm>{signName(p.sunSign, mode)}</Nm>
      </dd>
      <dt>Lunar month</dt>
      <dd>
        {masaShow !== 'purnimanta' && (
          <span>
            <Nm>{masaLabel(p.masa.amanta.name, p.masa.amanta.adhika, mode)}</Nm> <span className="muted">(amānta)</span>
          </span>
        )}
        {masaShow === 'both' && ', '}
        {masaShow !== 'amanta' && (
          <span>
            <Nm>{masaLabel(p.masa.purnimanta.name, p.masa.purnimanta.adhika, mode)}</Nm> <span className="muted">(pūrṇimānta)</span>
          </span>
        )}
      </dd>
      <dt>
        <Nm mode="iast">Saṃvat</Nm>
      </dt>
      <dd>
        Vikrama {p.year.vsChaitradi} · Śaka {p.year.shaka} · <Nm mode="en">{SAMVATSARA_NAMES[p.year.samvatsaraNorth] ?? '?'}</Nm>
        <span className="muted"> (north) / </span>
        <Nm mode="en">{SAMVATSARA_NAMES[p.year.samvatsaraSouth] ?? '?'}</Nm>
        <span className="muted"> (south)</span>
      </dd>
      <dt>
        <Nm mode="iast">Ayanāṃśa</Nm>
      </dt>
      <dd>
        {chart.ayanamsa.mode} <span className="num">{formatDms(chart.ayanamsa.displayDeg)}</span>{' '}
        <span className="muted">({chart.settings.core.ayanamsa.display})</span>
      </dd>
      <dt>
        <Nm mode="iast">Ayana / Ṛtu</Nm>
      </dt>
      <dd>
        {p.ayana === 'uttarayana' ? 'Uttarāyaṇa' : 'Dakṣiṇāyana'} / {p.ritu}
      </dd>
      {ishta && (
        <>
          <dt>
            <Nm mode="iast">Iṣṭa kāla</Nm>
          </dt>
          <dd className="num" title="Elapsed since sunrise; 1 ghaṭī = 24 min (display §9.6)">
            {ishta}
          </dd>
        </>
      )}
    </dl>
  )
}
