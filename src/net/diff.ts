// Keyed patches: what changed in the host's town since the last patch (online-coop design, Decision 2).
// Entities and players are compared by id, the map's arrays by index, and every other top-level
// key whole. The host keeps the text it last sent, so unchanged things cost one stringify each.
// Fractions are rounded to 3 decimals: guests only show the town, they never simulate it.
import type { GameState } from '../sim/types'

const round = (_k: string, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v)
export const toText = (v: unknown): string => JSON.stringify(v, round)

/** Things that walk get rounded positions; everything else is cheaper without the replacer (most entities are trees). */
const MOVING = new Set(['resident', 'visitor'])
const entityText = (e: unknown): string => (MOVING.has((e as { kind?: string }).kind ?? '') ? toText(e) : JSON.stringify(e))

/** Arrays sent tile by tile. */
const ARRAYS = [
  ['map', 'terrain'],
  ['map', 'floor'],
  ['map', 'occupant'],
  ['land', 'owned'],
] as const
type ArrayKey = `${(typeof ARRAYS)[number][0]}.${(typeof ARRAYS)[number][1]}`

/** Never sent: guests don't simulate, so they don't need the random state. */
const SKIP = new Set(['rng', 'players', 'entities'])
/** Objects whose non-array fields are merged into the guest's copy, keeping its arrays. */
const MERGED = new Set(['map', 'land'])

export interface Patch {
  tick: number
  /** Whole top-level values (map and land without their arrays, merged). */
  top?: Record<string, unknown>
  /** Changed entities and players; null means removed. */
  ents?: Record<string, unknown>
  plrs?: Record<string, unknown>
  /** Changed array elements as flat [index, value, index, value, ...] lists. */
  idx?: Partial<Record<ArrayKey, unknown[]>>
}

function withoutArrays(o: object): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(o)) if (!Array.isArray(v)) out[k] = v
  return out
}

function topValue(s: GameState, key: string): unknown {
  const v = (s as unknown as Record<string, unknown>)[key]
  return MERGED.has(key) && v && typeof v === 'object' ? withoutArrays(v) : v
}

function arrayOf(s: GameState, [a, b]: (typeof ARRAYS)[number]): unknown[] {
  return (s[a] as unknown as Record<string, unknown[]>)[b]!
}

/**
 * Builds patches against the text last sent. Created from the state a snapshot was taken of, so
 * snapshot + every later patch = the host's state.
 */
export function createDiffer(s: GameState) {
  let top = new Map<string, string>()
  let ents = new Map<string, string>()
  let plrs = new Map<string, string>()
  let arrays = new Map<string, unknown[]>()

  function reset(st: GameState) {
    top = new Map()
    ents = new Map()
    plrs = new Map()
    arrays = new Map()
    for (const key of Object.keys(st)) if (!SKIP.has(key)) top.set(key, toText(topValue(st, key)))
    for (const [id, e] of Object.entries(st.entities)) ents.set(id, entityText(e))
    for (const [id, p] of Object.entries(st.players)) plrs.set(id, toText(p))
    for (const a of ARRAYS) arrays.set(`${a[0]}.${a[1]}`, arrayOf(st, a).slice())
  }
  reset(s)

  /** Diff one keyed collection, returning "id":text pairs (text is already JSON). */
  function keyed(now: Record<string, unknown>, cache: Map<string, string>, text0: (v: unknown) => string): string[] {
    const out: string[] = []
    for (const [id, v] of Object.entries(now)) {
      const text = text0(v)
      if (cache.get(id) !== text) {
        cache.set(id, text)
        out.push(`${JSON.stringify(id)}:${text}`)
      }
    }
    for (const id of cache.keys()) {
      if (!(id in now)) {
        cache.delete(id)
        out.push(`${JSON.stringify(id)}:null`)
      }
    }
    return out
  }

  return {
    reset,
    /** The patch since the last call, as JSON text (shared by every guest). */
    patch(st: GameState): string {
      const parts: string[] = [`"tick":${st.tick}`]
      const topParts: string[] = []
      for (const key of Object.keys(st)) {
        if (SKIP.has(key) || key === 'tick') continue
        const text = toText(topValue(st, key))
        if (top.get(key) !== text) {
          top.set(key, text)
          topParts.push(`${JSON.stringify(key)}:${text}`)
        }
      }
      if (topParts.length) parts.push(`"top":{${topParts.join(',')}}`)
      const e = keyed(st.entities, ents, entityText)
      if (e.length) parts.push(`"ents":{${e.join(',')}}`)
      const p = keyed(st.players, plrs, toText)
      if (p.length) parts.push(`"plrs":{${p.join(',')}}`)
      const idxParts: string[] = []
      for (const a of ARRAYS) {
        const key = `${a[0]}.${a[1]}`
        const now = arrayOf(st, a)
        const was = arrays.get(key)!
        const changed: unknown[] = []
        for (let i = 0; i < now.length; i++) {
          if (now[i] !== was[i]) {
            changed.push(i, now[i])
            was[i] = now[i]
          }
        }
        if (changed.length) idxParts.push(`${JSON.stringify(key)}:${JSON.stringify(changed)}`)
      }
      if (idxParts.length) parts.push(`"idx":{${idxParts.join(',')}}`)
      return `{${parts.join(',')}}`
    },
  }
}

/** Apply a patch to a guest's copy of the town, in place. */
export function applyPatch(s: GameState, p: Patch): void {
  const st = s as unknown as Record<string, unknown>
  s.tick = p.tick
  if (p.top) {
    for (const [key, v] of Object.entries(p.top)) {
      if (MERGED.has(key) && v && typeof v === 'object') Object.assign(st[key] as object, v)
      else st[key] = v
    }
  }
  const keyed = (into: Record<string, unknown>, changes: Record<string, unknown> | undefined) => {
    if (!changes) return
    for (const [id, v] of Object.entries(changes)) {
      if (v === null) delete into[id]
      else into[id] = v
    }
  }
  keyed(s.entities as Record<string, unknown>, p.ents)
  keyed(s.players as Record<string, unknown>, p.plrs)
  if (p.idx) {
    for (const a of ARRAYS) {
      const list = p.idx[`${a[0]}.${a[1]}`]
      if (!list) continue
      const arr = arrayOf(s, a)
      for (let i = 0; i + 1 < list.length; i += 2) arr[list[i] as number] = list[i + 1]
    }
  }
}
