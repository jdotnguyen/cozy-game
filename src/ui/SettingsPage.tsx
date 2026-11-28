// The Settings page: "This device" settings kept in the browser, and "This town" settings kept in
// the town's save and changed through sim commands (settings spec; design.md, Decision 13).
import { useState } from 'react'
import { Panel } from './kit/Panel'
import { Tabs } from './kit/Tabs'
import { jsonEqual, useSession, useSimSelector } from '../game/hooks'
import { resetTips, setShowTips, useTips } from '../game/tips'
import { DEFAULT_PREFS, setPrefs, usePrefs, type Prefs } from '../game/settings'
import type { AbilityId, WorldSettings } from '../sim'
import { hasAbility } from '../sim/tiers'
import { TOWN_SETTINGS, type TownSetting } from '../sim/townSettings'

interface DeviceSetting {
  /** Only the volume and graphics prefs show here; the co-op name and character are set when inviting or joining. */
  key: 'musicVolume' | 'sfxVolume' | 'ambientOcclusion'
  label: string
  description: string
  kind: 'range' | 'boolean'
}

export const DEVICE_SETTINGS: readonly DeviceSetting[] = [
  { key: 'musicVolume', kind: 'range', label: 'Music volume', description: 'How loud the background music plays.' },
  { key: 'sfxVolume', kind: 'range', label: 'Sound effects volume', description: 'How loud chopping, building and coin sounds play.' },
  {
    key: 'ambientOcclusion', kind: 'boolean', label: 'Soft shadows between objects',
    description: 'Gentle shading where objects meet (ambient occlusion). Turn off on slower computers.',
  },
]

const pct = (v: number) => `${Math.round(v * 100)}%`
const fmtDefault = (v: number | boolean, unit = '') => (typeof v === 'boolean' ? (v ? 'on' : 'off') : `${v}${unit}`)

function Row({ label, description, def, isDefault, onReset, children }: {
  label: string; description: string; def: string; isDefault: boolean; onReset: () => void; children: React.ReactNode
}) {
  return (
    <div className="list-row setting">
      <div className="head">
        <span className="grow">{label}</span>
        {children}
        <button type="button" data-size="sm" disabled={isDefault} title={`Reset to ${def}`} onClick={onReset}>Reset</button>
      </div>
      <div className="desc">{description} Default: {def}.</div>
    </div>
  )
}

/** Controls for the town settings, used by the Settings page and the new-town screen. */
export function TownSettingControls({ values, onChange, has }: {
  values: WorldSettings
  onChange: (key: string, value: number | boolean) => void
  /** Whether the town has a tier ability; settings that require one are hidden without it (and on the new-town screen). */
  has?: (ability: AbilityId) => boolean
}) {
  const control = (d: TownSetting) => {
    if (d.kind === 'boolean') {
      const v = d.get(values)
      return <input type="checkbox" aria-label={d.label} checked={v} onChange={(e) => onChange(d.key, e.target.checked)} />
    }
    const v = d.get(values)
    return (
      <>
        <input type="range" aria-label={d.label} min={d.min} max={d.max} step={d.step} value={v} onChange={(e) => onChange(d.key, Number(e.target.value))} />
        <span className="value">{v}{d.unit}</span>
      </>
    )
  }
  return (
    <div className="list-group">
      {TOWN_SETTINGS.filter((d) => !d.requires || has?.(d.requires)).map((d) => (
        <Row key={d.key} label={d.label} description={d.description} def={fmtDefault(d.default, d.kind === 'number' ? d.unit : '')}
          isDefault={d.get(values) === d.default} onReset={() => onChange(d.key, d.default)}>
          {control(d)}
        </Row>
      ))}
    </div>
  )
}

/** Show tips switch and Reset tips (tips spec); both are kept on this device. */
function TipSettings() {
  const { show } = useTips()
  const [result, setResult] = useState<string | null>(null)
  return (
    <div className="list-row setting">
      <div className="head">
        <span className="grow">Show tips</span>
        <input type="checkbox" aria-label="Show tips" checked={show} onChange={(e) => setShowTips(e.target.checked)} />
        <button
          type="button"
          data-size="sm"
          onClick={() => {
            const n = resetTips()
            setResult(`${n} ${n === 1 ? 'tip' : 'tips'} reset`)
          }}
        >
          Reset tips
        </button>
      </div>
      <div className="desc">Little hints the first time something happens. {result ?? 'Reset shows them all again.'}</div>
    </div>
  )
}

export function SettingsPage({ onClose }: { onClose: () => void }) {
  const session = useSession()
  const prefs = usePrefs()
  const town = useSimSelector((s) => s.settings, jsonEqual)
  const abilities = useSimSelector((s) => (['autoSell'] as AbilityId[]).filter((a) => hasAbility(s, a)), jsonEqual)
  const [pickedTab, setTab] = useState<'device' | 'town'>('device')
  // A guest can't change the host's town, so they only get the settings kept on this device.
  const guest = session.mode === 'guest'
  const tab = guest ? 'device' : pickedTab
  const setTown = (key: string, value: number | boolean) => {
    session.send({ type: 'setTownSetting', key, value })
    if (key === 'showNotebook') session.setUi({ notebookOpen: !!value })
  }
  return (
    <Panel
      className="settings"
      role="dialog"
      aria-label="Settings"
      title="Settings"
      bar={
        guest ? undefined : (
          <Tabs
            label="Settings"
            value={tab}
            onChange={setTab}
            tabs={[{ id: 'device', label: 'This device' }, { id: 'town', label: 'This town' }]}
          />
        )
      }
    >
      {tab === 'device' ? (
        <>
          <div className="muted">Kept in this browser, for every town.</div>
          <div className="list-group">
          {DEVICE_SETTINGS.map((d) => {
            const v = prefs[d.key]
            const def = DEFAULT_PREFS[d.key]
            return (
              <Row key={d.key} label={d.label} description={d.description} def={typeof def === 'number' ? pct(def) : fmtDefault(def)}
                isDefault={v === def} onReset={() => setPrefs({ [d.key]: def } as Partial<Prefs>)}>
                {d.kind === 'range' ? (
                  <>
                    <input type="range" aria-label={d.label} min={0} max={1} step={0.05} value={v as number} onChange={(e) => setPrefs({ [d.key]: Number(e.target.value) } as Partial<Prefs>)} />
                    <span className="value">{pct(v as number)}</span>
                  </>
                ) : (
                  <input type="checkbox" aria-label={d.label} checked={v as boolean} onChange={(e) => setPrefs({ [d.key]: e.target.checked } as Partial<Prefs>)} />
                )}
              </Row>
            )
          })}
          <TipSettings />
          </div>
        </>
      ) : (
        <>
          <div className="muted">Saved with this town, and kept in exported saves.</div>
          <TownSettingControls values={town} onChange={setTown} has={(a) => abilities.includes(a)} />
        </>
      )}
      <div className="row end">
        <button type="button" data-role="go" onClick={onClose}>Done</button>
      </div>
    </Panel>
  )
}
