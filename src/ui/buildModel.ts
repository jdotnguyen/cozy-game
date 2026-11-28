// Pure helpers for the build menu and tools: decoration grouping, the build-choice string, brush lines.
import { DECOR, DECOR_SETS, type DecorSetId } from '../sim/decor'
import { BUILDINGS } from '../sim/buildings'
import type { BuildingType, GameState } from '../sim/types'
import { alreadyHasOne, isUnlocked } from '../sim/features/building'
import { unlockLabel } from '../sim/features/decorations'
import { buildingUnlockLabel, isDecorSetUnlocked } from '../sim/tiers'

export interface MenuEntryState {
  type: BuildingType
  /** The build menu can start placing it. */
  available: boolean
  /** Why not: "Unlocks at Industry tier 4", "The town already has one", or plain "Locked". */
  note: string | null
}

/** How one building shows in the build menu: available, locked (with what unlocks it) or already built. */
export function menuEntry(s: GameState, type: BuildingType): MenuEntryState {
  if (!isUnlocked(s, type)) return { type, available: false, note: BUILDINGS[type].unlock === 'reward' ? `Unlocks at ${buildingUnlockLabel(type)}` : 'Locked' }
  if (alreadyHasOne(s, type)) return { type, available: false, note: 'The town already has one' }
  return { type, available: true, note: null }
}

export interface DecorPieceEntry {
  id: string
  name: string
  price: number
  affordable: boolean
}

export interface DecorGroup {
  set: DecorSetId
  name: string
  unlocked: boolean
  /** "Culture tier 1" for a locked set, else null. */
  unlockedBy: string | null
  pieces: DecorPieceEntry[]
}

/** Every decoration set with its pieces, in data order; locked sets say what unlocks them. */
export function decorGroups(s: GameState): DecorGroup[] {
  return (Object.keys(DECOR_SETS) as DecorSetId[]).map((set) => {
    const unlocked = isDecorSetUnlocked(s, set)
    return {
      set,
      name: DECOR_SETS[set].name,
      unlocked,
      unlockedBy: unlocked ? null : unlockLabel(set),
      pieces: Object.entries(DECOR)
        .filter(([, d]) => d.set === set)
        .map(([id, d]) => ({ id, name: d.name, price: d.price, affordable: s.coins >= d.price })),
    }
  })
}

const DECOR_PREFIX = 'decor:'

/** `decor:<id>` for a piece, else the building type. */
export function parseBuildChoice(building: string): { type: string; decor?: string } {
  return building.startsWith(DECOR_PREFIX) ? { type: 'decor', decor: building.slice(DECOR_PREFIX.length) } : { type: building }
}

export const decorChoice = (id: string) => DECOR_PREFIX + id

/** Every tile index on the straight line between two tiles (inclusive), so a fast drag leaves no gaps. */
export function lineTiles(x0: number, z0: number, x1: number, z1: number, mapW: number): number[] {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0))
  const out: number[] = []
  for (let i = 0; i <= n; i++) {
    const t = n === 0 ? 0 : i / n
    out.push(Math.round(z0 + (z1 - z0) * t) * mapW + Math.round(x0 + (x1 - x0) * t))
  }
  return out
}
