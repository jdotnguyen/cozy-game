// Player preferences (not part of a town save): volumes and graphics quality, kept in localStorage.
import { useSyncExternalStore } from 'react'

export interface Prefs {
  musicVolume: number
  sfxVolume: number
  /** Ambient occlusion (design.md, Decision 6: on by default, can be turned off). */
  ambientOcclusion: boolean
  /** Co-op: the name shown to friends, and the character used when joining (online-coop spec). */
  playerName: string
  guestCharacter: string
}

const KEY = 'cozy-town:prefs'
export const DEFAULT_PREFS: Prefs = { musicVolume: 0.5, sfxVolume: 0.7, ambientOcclusion: true, playerName: '', guestCharacter: 'characterMaleB' }

function load(): Prefs {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null
    return raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Prefs>) } : { ...DEFAULT_PREFS }
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

let prefs = load()
const listeners = new Set<() => void>()

export function getPrefs(): Prefs {
  return prefs
}

export function setPrefs(patch: Partial<Prefs>): void {
  prefs = { ...prefs, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs))
  } catch {
    // storage unavailable: keep in memory only
  }
  for (const l of listeners) l()
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => prefs,
  )
}
