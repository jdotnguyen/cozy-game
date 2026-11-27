import { createContext, useContext, useRef, useSyncExternalStore } from 'react'
import type { GameState } from '../sim'
import type { Session, UiState } from './session'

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
  const cache = useRef<{ value: T } | null>(null)
  const getSnapshot = () => {
    const next = selector(session.state())
    if (cache.current && equal(cache.current.value, next)) return cache.current.value
    cache.current = { value: next }
    return next
  }
  return useSyncExternalStore((cb) => session.sim.subscribe(cb), getSnapshot)
}

export function useUi<T>(selector: (ui: UiState) => T): T {
  const session = useSession()
  return useSyncExternalStore(
    (cb) => session.subscribeUi(cb),
    () => selector(session.ui),
  )
}

export const shallowArrayEqual = <T,>(a: readonly T[], b: readonly T[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]))

export const jsonEqual = <T,>(a: T, b: T) => JSON.stringify(a) === JSON.stringify(b)
