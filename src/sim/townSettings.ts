// "This town" settings: what they are, their defaults and ranges, and the one command that changes
// them (settings spec). The Settings page and the new-town screen read the same list.
import { on } from './commands'
import { TUNING } from './tuning'
import type { AbilityId, GameState, WorldSettings } from './types'

interface Base {
  key: string
  label: string
  description: string
  /** Shown only once the town has this tier ability (the keep level needs Auto-sell surplus). */
  requires?: AbilityId
}

export interface NumberSetting extends Base {
  kind: 'number'
  min: number
  max: number
  step: number
  unit: string
  default: number
  get(w: WorldSettings): number
  set(w: WorldSettings, v: number): void
}

export interface BooleanSetting extends Base {
  kind: 'boolean'
  default: boolean
  get(w: WorldSettings): boolean
  set(w: WorldSettings, v: boolean): void
}

export type TownSetting = NumberSetting | BooleanSetting

export const TOWN_SETTINGS: readonly TownSetting[] = [
  {
    key: 'courierFallbackSecs',
    kind: 'number',
    label: 'Courier fallback delay',
    description: 'How long a delivery waits for a courier before the workplace’s own staff carry it.',
    min: TUNING.courierFallbackSecs.min,
    max: TUNING.courierFallbackSecs.max,
    step: 5,
    unit: 's',
    default: TUNING.courierFallbackSecs.default,
    get: (w) => w.rules.courierFallbackSecs,
    set: (w, v) => { w.rules.courierFallbackSecs = v },
  },
  {
    key: 'morningRebalance',
    kind: 'boolean',
    label: 'Morning rebalancing',
    description: 'Each morning, workers the town placed move to where they are needed most. Pinned workers stay.',
    default: true,
    get: (w) => w.rules.morningRebalance,
    set: (w, v) => { w.rules.morningRebalance = v },
  },
  {
    key: 'maxVisitors',
    kind: 'number',
    label: 'Most visitors at once',
    description: 'How many visitors can be in town at the same time. 0 turns visitors off.',
    min: TUNING.maxVisitors.min,
    max: TUNING.maxVisitors.max,
    step: 1,
    unit: '',
    default: TUNING.maxVisitors.default,
    get: (w) => w.rules.maxVisitors,
    set: (w, v) => { w.rules.maxVisitors = v },
  },
  {
    key: 'keepLevel',
    kind: 'number',
    label: 'Auto-sell keep level',
    description: 'Stalls sell what storage holds above this many of each item.',
    min: TUNING.keepLevel.min,
    max: TUNING.keepLevel.max,
    step: 5,
    unit: '',
    default: TUNING.keepLevel.default,
    requires: 'autoSell',
    get: (w) => w.rules.keepLevel,
    set: (w, v) => { w.rules.keepLevel = v },
  },
  {
    key: 'showNotebook',
    kind: 'boolean',
    label: 'Show the Mayor’s Notebook',
    description: 'The checklist of gentle goals. Hiding it never blocks or slows anything.',
    default: true,
    get: (w) => !w.notebookHidden,
    set: (w, v) => { w.notebookHidden = !v },
  },
]

export function townSetting(key: string): TownSetting | undefined {
  return TOWN_SETTINGS.find((d) => d.key === key)
}

/** Why a value is not allowed for a setting, or null if it is. */
export function townSettingProblem(key: string, value: unknown): string | null {
  const def = townSetting(key)
  if (!def) return 'Unknown setting'
  if (def.kind === 'boolean') return typeof value === 'boolean' ? null : `${def.label} is on or off`
  if (typeof value !== 'number' || !Number.isFinite(value) || value < def.min || value > def.max) {
    return `${def.label} must be between ${def.min} and ${def.max}${def.unit}`
  }
  return null
}

/** Apply a validated value to settings (also used by the new-town screen before a town exists). */
export function applyTownSetting(w: WorldSettings, key: string, value: number | boolean): void {
  const def = townSetting(key)
  if (!def) return
  if (def.kind === 'boolean') def.set(w, value as boolean)
  else def.set(w, Math.round(value as number))
}

export const HOST_ONLY_SETTINGS = 'Only the host can change town settings'
on('setTownSetting', (s: GameState, cmd, _ctx, p) => {
  if (p.id !== s.host) return HOST_ONLY_SETTINGS
  const problem = townSettingProblem(cmd.key, cmd.value)
  if (problem) return problem
  applyTownSetting(s.settings, cmd.key, cmd.value)
})
