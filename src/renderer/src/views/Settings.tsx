/**
 * Settings: every CalcSettings key grouped by spec with its citation, DISPUTED / UNVERIFIED flags, defaults marked;
 * and every display setting (display §3). Calculation changes go through `saveSettings` (validated by the engine);
 * the open chart is then recomputed by the shell.
 */
import { useId, useState } from 'react'
import type { CalcSettings, DeepPartial, DisplaySettings } from '@shared/types'
import { Badge, Panel, TabPanel, Tabs } from '../components/ui'
import { CALC_SETTING_GROUPS, DISPLAY_SETTING_GROUPS, getPath, patchFromPath, type SettingGroup, type SettingMeta } from '../model/settingsMeta'
import { useApp } from '../state'

export function SettingsView(): React.JSX.Element {
  const { calc, display, setCalc, setDisplay, resetSettings, groups, setGroups } = useApp()
  const [tab, setTab] = useState<'calc' | 'display'>('calc')
  const [filter, setFilter] = useState('')
  const prefix = useId()
  const q = filter.trim().toLowerCase()
  const match = (m: SettingMeta): boolean => !q || `${m.label} ${m.path} ${m.help} ${m.cite}`.toLowerCase().includes(q)
  return (
    <div className="settings">
      <div className="toolbar">
        <Tabs
          label="Settings section"
          idPrefix={prefix}
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'calc', label: 'Calculation' },
            { id: 'display', label: 'Display' },
          ]}
        />
        <span className="spacer" />
        <label className="small">
          Filter{' '}
          <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="e.g. ayanamsa" />
        </label>
        <button type="button" className="btn small" onClick={() => void resetSettings(tab)}>
          Reset {tab === 'calc' ? 'calculation' : 'display'} settings
        </button>
      </div>
      <TabPanel id={tab} idPrefix={prefix}>
        {tab === 'calc' ? (
          <>
            <p className="muted small">
              The first option of each list is the spec default. <Badge kind="disputed" /> = sources disagree; <Badge kind="unverified" /> = not confirmed in a
              primary source. Changing a value recomputes the open chart.
            </p>
            {CALC_SETTING_GROUPS.map((g) => (
              <SettingGroupPanel key={g.id} group={g} root={calc} match={match} onChange={(path, v) => void setCalc(patchFromPath(path, v) as DeepPartial<CalcSettings>)} />
            ))}
          </>
        ) : (
          <>
            <p className="muted small">Display settings never change computed values (display §3).</p>
            {DISPLAY_SETTING_GROUPS.map((g) => (
              <SettingGroupPanel key={g.id} group={g} root={display} match={match} onChange={(path, v) => setDisplay(patchFromPath(path, v) as DeepPartial<DisplaySettings>)} />
            ))}
            <Panel title="Optional chart groups (display §6.2)">
              <p className="muted small">Stored by the renderer: DisplaySettings has no keys for these groups.</p>
              {(
                [
                  ['specialLagnas', 'Special lagnas (HL, GL, BL, SL, PP)'],
                  ['arudhas', 'Ārūḍhas (AL, UL; D1 only)'],
                  ['upagrahas', 'Upagrahas (Md, Gk, Dh, …)'],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="setting-check">
                  <input type="checkbox" checked={groups[k]} onChange={(e) => setGroups({ ...groups, [k]: e.target.checked })} /> {label}
                </label>
              ))}
            </Panel>
          </>
        )}
      </TabPanel>
    </div>
  )
}

function SettingGroupPanel(props: { group: SettingGroup; root: unknown; match: (m: SettingMeta) => boolean; onChange: (path: string, v: unknown) => void }): React.JSX.Element | null {
  const items = props.group.items.filter(props.match)
  if (!items.length) return null
  return (
    <Panel
      title={
        <>
          {props.group.title} <span className="muted small">({props.group.spec})</span>
        </>
      }
    >
      <div className="settings-list">
        {items.map((m) => (
          <SettingRow key={m.path} meta={m} value={getPath(props.root, m.path)} onChange={(v) => props.onChange(m.path, v)} />
        ))}
      </div>
    </Panel>
  )
}

function SettingRow({ meta, value, onChange }: { meta: SettingMeta; value: unknown; onChange: (v: unknown) => void }): React.JSX.Element {
  const id = useId()
  const isDefault = meta.options && meta.options[0] !== undefined && meta.options[0].value === value
  let control: React.JSX.Element
  switch (meta.kind) {
    case 'boolean':
      control = <input id={id} type="checkbox" checked={value === true} disabled={meta.readOnly} onChange={(e) => onChange(e.target.checked)} />
      break
    case 'enum':
      control = (
        <select
          id={id}
          value={String(value)}
          disabled={meta.readOnly}
          onChange={(e) => {
            const opt = meta.options?.find((o) => String(o.value) === e.target.value)
            if (opt) onChange(opt.value)
          }}
        >
          {meta.options?.map((o, i) => (
            <option key={String(o.value)} value={String(o.value)}>
              {o.label}
              {i === 0 ? ' (default)' : ''}
              {o.note ? ` · ${o.note}` : ''}
            </option>
          ))}
        </select>
      )
      break
    case 'number':
      control = <NumberInput id={id} meta={meta} value={typeof value === 'number' ? value : 0} onChange={onChange} />
      break
    case 'enumArray': {
      const arr = Array.isArray(value) ? (value as unknown[]) : []
      control = (
        <fieldset className="enum-array" aria-labelledby={`${id}-label`}>
          {meta.options?.map((o) => (
            <label key={String(o.value)} className="small">
              <input
                type="checkbox"
                checked={arr.includes(o.value)}
                disabled={meta.readOnly}
                onChange={(e) => onChange(e.target.checked ? [...arr, o.value] : arr.filter((x) => x !== o.value))}
              />{' '}
              {o.label}
            </label>
          ))}
        </fieldset>
      )
      break
    }
    default:
      control = <code id={id}>{JSON.stringify(value)}</code>
  }
  return (
    <div className="setting-row">
      <div className="setting-head">
        <label htmlFor={id} id={`${id}-label`} className="setting-label">
          {meta.label}
        </label>
        {meta.disputed && <Badge kind="disputed" />}
        {meta.unverified && <Badge kind="unverified" />}
        {meta.readOnly && <span className="muted small">(fixed in the UI)</span>}
        <span className="cite">{meta.cite}</span>
      </div>
      <div className="setting-control">
        {control}
        {meta.kind === 'enum' && !isDefault && <span className="muted small"> changed from default</span>}
      </div>
      {meta.help && <p className="setting-help muted small">{meta.help}</p>}
      <code className="setting-path muted small">{meta.path}</code>
    </div>
  )
}

function NumberInput({ id, meta, value, onChange }: { id: string; meta: SettingMeta; value: number; onChange: (v: unknown) => void }): React.JSX.Element {
  const [text, setText] = useState(String(value))
  const [shown, setShown] = useState(value)
  if (shown !== value) {
    setShown(value)
    setText(String(value))
  }
  const commit = (): void => {
    const v = Number(text)
    const bad = !Number.isFinite(v) || (meta.min !== undefined && v < meta.min) || (meta.max !== undefined && v > meta.max) || (meta.integer && !Number.isInteger(v))
    if (bad) {
      setText(String(value))
      return
    }
    if (v !== value) onChange(v)
  }
  return (
    <input
      id={id}
      type="number"
      value={text}
      min={meta.min}
      max={meta.max}
      step={meta.step}
      disabled={meta.readOnly}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
      }}
    />
  )
}
