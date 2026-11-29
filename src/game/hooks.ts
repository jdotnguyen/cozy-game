import { createContext, useContext, useRef, useSyncExternalStore } from 'react'
import type { GameState } from '../sim'
import type { RosterEntry, Session, UiState } from './session'

export const SessionContext = createContext<Session | null>(null)

export function useSession(): Session {
  const s = useContext(SessionContext)
  if (!s) throw new Error('useSession outside a game')
  return s
}

/**
 * Subscribe a React component to a slice of sim state (design.md, Decision 3). The selector runs
 * after every tick; the component re-renders only when the selected value changes (by `equal`).
 */
export function useSimSelector<T>(selector: (s: GameState) => T, equal: (a: T, b: T) => boolean = Object.is): T {
  const session = useSession()
  const cache = useRef<SnapshotCache<T>>({})
  return useSyncExternalStore((cb) => session.sim.subscribe(cb), () => snapshot(cache.current, selector(session.state()), equal))
}

export interface SnapshotCache<T> {
  value?: T
  key?: string
}

/**
 * The cached value, or `next` if it changed. With `jsonEqual` the comparison is against a frozen
 * copy: the sim mutates its state in place, so a selector that returns a live object (a backpack
 * array) would otherwise be compared with itself and never re-render.
 */
export function snapshot<T>(cache: SnapshotCache<T>, next: T, equal: (a: T, b: T) => boolean): T {
  if (equal === jsonEqual) {
    const key = JSON.stringify(next) ?? 'undefined'
    if (cache.key === key) return cache.value as T
    cache.key = key
    cache.value = next === undefined ? next : (JSON.parse(key) as T)
    return cache.value
  }
  if ('value' in cache && equal(cache.value as T, next)) return cache.value as T
  cache.value = next
  return next
}

export function useUi<T>(selector: (ui: UiState) => T): T {
  const session = useSession()
  return useSyncExternalStore(
    (cb) => session.subscribeUi(cb),
    () => selector(session.ui),
  )
}

const EMPTY_ROSTER: RosterEntry[] = []

/** Everyone in town (host first) while co-op is on; empty in a solo game. */
export function useRoster(): RosterEntry[] {
  const session = useSession()
  return useSyncExternalStore(
    (cb) => session.subscribeUi(cb),
    () => session.net?.roster() ?? EMPTY_ROSTER,
  )
}

export const shallowArrayEqual = <T,>(a: readonly T[], b: readonly T[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]))

export const jsonEqual = <T,>(a: T, b: T) => JSON.stringify(a) === JSON.stringify(b)
