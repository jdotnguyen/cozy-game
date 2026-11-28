import { useMemo, useState } from 'react'
import { PLAYER_CHARACTERS } from '../assets/manifest'
import { defaultSettings, newGame, type MapSize, type WorldSettings } from '../sim'
import { CHARACTER_LABELS } from './characters'
import { MapPreview } from './MapPreview'
import { normalizeSeed, randomSeed } from './seeds'
import { TownSettingControls } from './SettingsPage'
import { applyTownSetting } from '../sim/townSettings'

const SIZES: { id: MapSize; label: string }[] = [
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
]

/** Pick one of the player characters; shared by the new-town and join screens. */
export function CharacterChooser({ legend, value, onChange }: { legend: string; value: string; onChange: (character: string) => void }) {
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      <div className="chips">
        {PLAYER_CHARACTERS.map((c) => (
          <button key={c} type="button" data-role={value === c ? 'info' : undefined} aria-pressed={value === c} onClick={() => onChange(c)}>
            {CHARACTER_LABELS[c]}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function SetupScreen({ onStart, onBack }: { onStart: (settings: WorldSettings) => void; onBack: () => void }) {
  const [settings, setSettings] = useState<WorldSettings>(() => ({ ...defaultSettings(randomSeed()), starterTown: true }))
  const [seedText, setSeedText] = useState(settings.seed)
  const preview = useMemo(() => newGame(settings), [settings])
  const set = (patch: Partial<WorldSettings>) => setSettings((s) => ({ ...s, ...patch }))

  const applySeed = () => {
    const seed = normalizeSeed(seedText)
    if (seed) {
      setSeedText(seed)
      set({ seed })
    }
  }

  return (
    <div className="screen setup">
      <div className="card setup-card">
        <h1>New town</h1>
        <div className="setup-grid">
          <div className="setup-left">
            <MapPreview state={preview} />
            <div className="row">
              <label className="field">
                <span>Seed</span>
                <input
                  aria-label="Seed"
                  value={seedText}
                  onChange={(e) => setSeedText(e.target.value)}
                  onBlur={applySeed}
                  onKeyDown={(e) => e.key === 'Enter' && applySeed()}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  const seed = randomSeed()
                  setSeedText(seed)
                  set({ seed })
                }}
              >
                🎲 Randomize
              </button>
            </div>
          </div>
          <div className="setup-right">
            <label className="field">
              <span>Town name</span>
              <input aria-label="Town name" value={settings.townName} maxLength={28} onChange={(e) => set({ townName: e.target.value })} />
            </label>
            <fieldset className="field">
              <legend>Map size</legend>
              <div className="segmented">
                {SIZES.map((sz) => (
                  <button key={sz.id} type="button" data-role={settings.size === sz.id ? 'info' : undefined} aria-pressed={settings.size === sz.id} onClick={() => set({ size: sz.id })}>
                    {sz.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <CharacterChooser legend="Your mayor" value={settings.playerCharacter} onChange={(c) => set({ playerCharacter: c })} />
            <label className="check">
              <input type="checkbox" checked={settings.starterTown} onChange={(e) => set({ starterTown: e.target.checked })} />
              Start with a small town
            </label>
            <label className="check">
              <input type="checkbox" checked={settings.everythingUnlocked} onChange={(e) => set({ everythingUnlocked: e.target.checked })} />
              Start with everything unlocked
            </label>
            <details className="advanced">
              <summary>Advanced</summary>
              <TownSettingControls
                values={settings}
                onChange={(key, value) =>
                  setSettings((prev) => {
                    const next = { ...prev, rules: { ...prev.rules } }
                    applyTownSetting(next, key, value)
                    return next
                  })
                }
              />
            </details>
          </div>
        </div>
        <div className="row end">
          <button type="button" data-role="ghost" onClick={onBack}>
            Back
          </button>
          <button type="button" data-role="go" data-size="lg" onClick={() => onStart({ ...settings, townName: settings.townName.trim() || 'Cozy Town' })}>
            Start town
          </button>
        </div>
      </div>
    </div>
  )
}
