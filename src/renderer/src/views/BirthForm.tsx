/**
 * Birth data form (astro-core §4): name, date, time with seconds, place typeahead, editable lat/lon/elevation/zone,
 * time mode (IANA zone / LMT / fixed offset), and the explicit resolution prompt when `resolveTime` reports an
 * ambiguous or nonexistent wall time (astro-core §4.3; never picked silently) or Indian historical offsets (§4.5).
 */
import { useState, type FormEvent } from 'react'
import type { ChartInput, ChartResult, HistoricalOffsetAlternative, Place, SavedChartFile, TimeResolution } from '@shared/types'
import { unwrap, errorText } from '../api'
import { buildInput, fieldsFromInput, formatOffsetInput, lmtOffsetMinutes, parseOffset, EMPTY_FIELDS, type BirthFields } from '../model/birthInput'
import { formatOffset } from '../model/time'
import { useApp } from '../state'
import { PlaceSearch } from '../components/PlaceSearch'
import { Dialog, Segmented } from '../components/ui'

export interface ComputedChart {
  chart: ChartResult
  id: string | null
}

export function resolvedOf(chart: ChartResult): SavedChartFile['resolved'] {
  const t = chart.time
  return {
    zone: t.zone,
    offsetMinutes: t.offsetMinutes ?? 0,
    offsetSource: t.offsetSource ?? 'iana',
    tzdataVersion: t.tzdataVersion,
    jdUt: t.jdUt,
    jdTt: t.jdTt,
    deltaTSeconds: t.deltaTSeconds ?? 0,
    jdConversion: t.jdConversion,
  }
}

const HIST_LABEL: Record<HistoricalOffsetAlternative['label'], string> = {
  Calcutta: 'Calcutta time',
  Bombay: 'Bombay time',
  Madras: 'Madras time',
  IST: 'Indian Standard Time',
  WarTime: 'War time (IST + 1 h)',
  LMT: 'Local Mean Time of birthplace',
}

type Pending =
  | { kind: 'choose'; input: ChartInput; res: TimeResolution }
  | { kind: 'historical'; input: ChartInput; res: TimeResolution; chart: ChartResult }
  | null

export function BirthForm(props: {
  initial?: ChartInput | null
  editingId?: string | null
  onDone: (c: ComputedChart) => void
  onCancel?: () => void
}): React.JSX.Element {
  const { api, calc, notify } = useApp()
  const [f, setF] = useState<BirthFields>(() => (props.initial ? fieldsFromInput(props.initial) : { ...EMPTY_FIELDS, timeMode: calc.core.time.mode }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [save, setSave] = useState(true)
  const [pending, setPending] = useState<Pending>(null)
  const [placeKey, setPlaceKey] = useState(0)

  const set = <K extends keyof BirthFields>(k: K, v: BirthFields[K]): void => setF((s) => ({ ...s, [k]: v }))

  const onPlace = (p: Place): void => {
    setF((s) => ({ ...s, placeName: p.name, lat: String(p.lat), lon: String(p.lon), elevation: String(p.elevation), tz: p.tz }))
  }

  const finish = async (chart: ChartResult): Promise<void> => {
    let id: string | null = props.editingId ?? null
    if (save) {
      try {
        const file = unwrap(await api.saveChart({ ...(id ? { id } : {}), input: chart.input, resolved: resolvedOf(chart), settings: chart.settings }))
        id = file.id
        notify(`Saved "${chart.input.name}".`)
      } catch (e) {
        notify(`Chart computed but not saved: ${errorText(e)}`, 'error')
      }
    }
    props.onDone({ chart, id })
  }

  const compute = async (input: ChartInput): Promise<ChartResult | null> => {
    try {
      return unwrap(await api.computeChart({ input, settings: calc }))
    } catch (e) {
      notify(`Could not compute the chart: ${errorText(e)}`, 'error')
      return null
    }
  }

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const { input, errors: errs } = buildInput(f)
    setErrors(errs)
    if (!input) return
    setBusy(true)
    try {
      const res = unwrap(await api.resolveTime({ input, settings: calc }))
      if (res.status !== 'ok') {
        setPending({ kind: 'choose', input, res })
        return
      }
      const chart = await compute(input)
      if (!chart) return
      if (res.historicalAlternatives.length > 0 && calc.core.time.indiaHistoricalWarning && input.timeMode === 'zone') {
        setPending({ kind: 'historical', input, res, chart })
        return
      }
      await finish(chart)
    } catch (err) {
      notify(`Time could not be resolved: ${errorText(err)}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  const choose = async (input: ChartInput): Promise<void> => {
    setPending(null)
    setBusy(true)
    try {
      const chart = await compute(input)
      if (chart) await finish(chart)
    } finally {
      setBusy(false)
    }
  }

  const lon = Number(f.lon)
  const lmt = Number.isFinite(lon) && f.lon.trim() !== '' ? formatOffset(lmtOffsetMinutes(lon)) : '—'
  const fieldErr = (k: string): React.JSX.Element | null =>
    errors[k] ? (
      <span id={`err-${k}`} className="error small" role="alert">
        {errors[k]}
      </span>
    ) : null
  const desc = (k: string): string | undefined => (errors[k] ? `err-${k}` : undefined)

  return (
    <form className="birth-form" onSubmit={(e) => void submit(e)} noValidate aria-label="Birth data">
      <div className="form-grid">
        <div className="field wide">
          <label htmlFor="bf-name">Name</label>
          <input id="bf-name" type="text" value={f.name} onChange={(e) => set('name', e.target.value)} autoFocus />
        </div>
        <div className="field">
          <label htmlFor="bf-date">Date (local)</label>
          <input id="bf-date" type="text" inputMode="numeric" placeholder="YYYY-MM-DD" value={f.date} onChange={(e) => set('date', e.target.value)} aria-invalid={!!errors.date} aria-describedby={desc('date')} />
          {fieldErr('date')}
        </div>
        <div className="field">
          <label htmlFor="bf-time">Time (24 h, with seconds)</label>
          <input id="bf-time" type="text" inputMode="numeric" placeholder="HH:MM:SS" value={f.time} onChange={(e) => set('time', e.target.value)} aria-invalid={!!errors.time} aria-describedby={desc('time')} />
          {fieldErr('time')}
        </div>
        <div className="field wide">
          <PlaceSearch key={placeKey} label="Birthplace" value={props.initial?.place ?? null} onPick={onPlace} id="bf-place" />
        </div>
        <div className="field">
          <label htmlFor="bf-pname">Place name</label>
          <input id="bf-pname" type="text" value={f.placeName} onChange={(e) => set('placeName', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="bf-lat">Latitude (° N +)</label>
          <input id="bf-lat" type="text" inputMode="decimal" value={f.lat} onChange={(e) => set('lat', e.target.value)} aria-invalid={!!errors.lat} aria-describedby={desc('lat')} />
          {fieldErr('lat')}
        </div>
        <div className="field">
          <label htmlFor="bf-lon">Longitude (° E +)</label>
          <input id="bf-lon" type="text" inputMode="decimal" value={f.lon} onChange={(e) => set('lon', e.target.value)} aria-invalid={!!errors.lon} aria-describedby={desc('lon')} />
          {fieldErr('lon')}
        </div>
        <div className="field">
          <label htmlFor="bf-elev">Elevation (m)</label>
          <input id="bf-elev" type="text" inputMode="decimal" value={f.elevation} onChange={(e) => set('elevation', e.target.value)} aria-invalid={!!errors.elevation} aria-describedby={desc('elevation')} />
          {fieldErr('elevation')}
        </div>
        <div className="field">
          <label htmlFor="bf-tz">IANA time zone</label>
          <input id="bf-tz" type="text" value={f.tz} onChange={(e) => set('tz', e.target.value)} aria-invalid={!!errors.tz} aria-describedby={desc('tz')} placeholder="Asia/Kolkata" />
          {fieldErr('tz')}
        </div>
        <div className="field wide">
          <span className="label">Time mode (astro-core §4.1)</span>
          <Segmented
            label="Time mode"
            value={f.timeMode}
            onChange={(v) => set('timeMode', v)}
            options={[
              { value: 'zone', label: 'IANA zone', title: 'Historical offsets and DST from the tz database' },
              { value: 'lmt', label: 'LMT', title: 'Local Mean Time: longitude × 4 minutes' },
              { value: 'fixedOffset', label: 'Fixed offset', title: 'A UTC offset you enter' },
            ]}
          />
          {f.timeMode === 'lmt' && <span className="muted small">LMT offset at this longitude: {lmt}</span>}
        </div>
        {f.timeMode === 'fixedOffset' && (
          <div className="field">
            <label htmlFor="bf-off">UTC offset</label>
            <input
              id="bf-off"
              type="text"
              value={f.fixedOffset}
              onChange={(e) => set('fixedOffset', e.target.value)}
              aria-invalid={!!errors.fixedOffset}
              aria-describedby={desc('fixedOffset')}
              placeholder="+05:30"
            />
            {fieldErr('fixedOffset')}
            {parseOffset(f.fixedOffset) !== null && <span className="muted small">{formatOffset(parseOffset(f.fixedOffset) ?? 0)}</span>}
          </div>
        )}
        <div className="field wide">
          <label htmlFor="bf-notes">Notes</label>
          <textarea id="bf-notes" rows={2} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
        </div>
      </div>
      <div className="form-actions">
        <label className="small">
          <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} /> Save to chart library
        </label>
        <span className="spacer" />
        {props.onCancel && (
          <button type="button" className="btn" onClick={props.onCancel}>
            Cancel
          </button>
        )}
        <button
          type="button"
          className="btn"
          onClick={() => {
            setF({ ...EMPTY_FIELDS, timeMode: calc.core.time.mode })
            setErrors({})
            setPlaceKey((k) => k + 1)
          }}
        >
          Clear
        </button>
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? 'Computing…' : 'Compute chart'}
        </button>
      </div>

      {pending?.kind === 'choose' && (
        <ResolutionDialog
          res={pending.res}
          input={pending.input}
          onCancel={() => setPending(null)}
          onChoose={(offsetMinutes) => void choose({ ...pending.input, offsetChoice: { offsetMinutes } })}
          onFixed={(offsetMinutes) => void choose({ ...pending.input, timeMode: 'fixedOffset', fixedOffsetMinutes: offsetMinutes, offsetChoice: null })}
        />
      )}
      {pending?.kind === 'historical' && (
        <HistoricalDialog
          res={pending.res}
          onKeep={() => {
            const c = pending.chart
            setPending(null)
            void finish(c)
          }}
          onFixed={(offsetMinutes, lmtMode) => {
            const base = pending.input
            void choose(lmtMode ? { ...base, timeMode: 'lmt', offsetChoice: null } : { ...base, timeMode: 'fixedOffset', fixedOffsetMinutes: offsetMinutes, offsetChoice: null })
          }}
          onCancel={() => setPending(null)}
        />
      )}
    </form>
  )
}

/**
 * Label one gap/overlap candidate. Labels are derived from the candidate itself, not its list index: the engine orders
 * candidates by UTC instant (earliest first), which for a spring-forward gap puts the NEW offset first.
 */
function candidateNote(res: TimeResolution, c: TimeResolution['candidates'][number]): string {
  if (res.status === 'ambiguous') {
    const earliest = res.candidates.reduce((m, x) => (x.jdUt < m ? x.jdUt : m), c.jdUt)
    return c.jdUt === earliest ? '(earlier instant, before the change)' : '(later instant, after the change)'
  }
  if (res.gap) {
    if (c.offsetMinutes === res.gap.offsetBefore) return '(old offset, before the jump)'
    if (c.offsetMinutes === res.gap.offsetAfter) return '(new offset, after the jump)'
  }
  return ''
}

function ResolutionDialog(props: {
  res: TimeResolution
  input: ChartInput
  onChoose: (offsetMinutes: number) => void
  onFixed: (offsetMinutes: number) => void
  onCancel: () => void
}): React.JSX.Element {
  const { res, input } = props
  const d = input.dateTime
  const wall = `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')} ${String(d.hour).padStart(2, '0')}:${String(d.minute).padStart(2, '0')}:${String(d.second).padStart(2, '0')}`
  const ambiguous = res.status === 'ambiguous'
  return (
    <Dialog title={ambiguous ? 'This local time occurred twice' : 'This local time did not exist'} onClose={props.onCancel}>
      <p>
        {ambiguous ? (
          <>
            In <strong>{res.zone ?? input.place.tz}</strong> the clock was set back, so <strong>{wall}</strong> happened twice. Choose which one was the
            birth time.
          </>
        ) : (
          <>
            In <strong>{res.zone ?? input.place.tz}</strong> the clock jumped forward
            {res.gap ? (
              <>
                {' '}
                from <span className="nowrap">{res.gap.wallBefore.replace('T', ' ')}</span> to{' '}
                <span className="nowrap">{res.gap.wallAfter.replace('T', ' ')}</span>
              </>
            ) : null}
            , so <strong>{wall}</strong> was never shown on a clock. Choose the offset the recorded time was read in.
          </>
        )}
      </p>
      <p className="muted small">astro-core §4.3: the application never picks for you.</p>
      <ul className="choice-list">
        {res.candidates.map((c, i) => (
          <li key={c.offsetMinutes}>
            <button type="button" className="btn choice" onClick={() => props.onChoose(c.offsetMinutes)} autoFocus={i === 0}>
              <strong>{formatOffset(c.offsetMinutes)}</strong>
              <span className="muted small num"> = {c.utcIso.replace('T', ' ').replace(/\.\d+Z$/, 'Z')}</span>
              <span className="small">
                {' '}
                {candidateNote(res, c)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {res.historicalAlternatives.length > 0 && <HistoricalChoices list={res.historicalAlternatives} onFixed={(m) => props.onFixed(m)} />}
    </Dialog>
  )
}

function HistoricalChoices({ list, onFixed }: { list: HistoricalOffsetAlternative[]; onFixed: (m: number, lmt: boolean) => void }): React.JSX.Element {
  return (
    <div>
      <h3 className="h-small">Indian historical time (astro-core §4.5)</h3>
      <ul className="choice-list">
        {list.map((a) => (
          <li key={a.label}>
            <button type="button" className="btn choice" onClick={() => onFixed(a.offsetMinutes, a.label === 'LMT')}>
              <strong>{HIST_LABEL[a.label]}</strong> <span className="num">{formatOffset(a.offsetMinutes)}</span>
              <span className="muted small"> ({formatOffsetInput(a.offsetMinutes)})</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function HistoricalDialog(props: { res: TimeResolution; onKeep: () => void; onFixed: (m: number, lmt: boolean) => void; onCancel: () => void }): React.JSX.Element {
  const { res } = props
  return (
    <Dialog
      title="Which clock was the birth time read from?"
      onClose={props.onCancel}
      footer={
        <button type="button" className="btn primary" onClick={props.onKeep} autoFocus>
          Keep {res.offsetMinutes !== null ? formatOffset(res.offsetMinutes) : 'zone offset'} ({res.zone})
        </button>
      }
    >
      <p>
        Before 1956 several civil times were in use in the Indian subcontinent. The time-zone database gives{' '}
        <strong>{res.offsetMinutes !== null ? formatOffset(res.offsetMinutes) : '—'}</strong>; the recorded time may have used another clock.
      </p>
      {res.warnings.map((w, i) => (
        <p key={i} className="muted small">
          {w.message}
        </p>
      ))}
      <HistoricalChoices list={res.historicalAlternatives} onFixed={props.onFixed} />
    </Dialog>
  )
}
