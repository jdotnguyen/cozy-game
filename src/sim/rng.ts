// Seeded PRNG (sfc32). Its state lives inside GameState so saves and replays stay deterministic.
// Math.random is banned in src/sim by lint (design.md, Decision 2).

export interface RngState {
  a: number
  b: number
  c: number
  d: number
}

/** 32-bit FNV-1a hash of a string. */
export function hashString(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

export function createRng(seed: number): RngState {
  const st: RngState = { a: 0x9e3779b9, b: 0x243f6a88, c: 0xb7e15162, d: seed >>> 0 }
  for (let i = 0; i < 15; i++) nextU32(st) // warm up
  return st
}

export function nextU32(s: RngState): number {
  const t = (((s.a + s.b) | 0) + s.d) | 0
  s.d = (s.d + 1) | 0
  s.a = s.b ^ (s.b >>> 9)
  s.b = (s.c + (s.c << 3)) | 0
  s.c = (s.c << 21) | (s.c >>> 11)
  s.c = (s.c + t) | 0
  return t >>> 0
}

/** Float in [0, 1). */
export function nextFloat(s: RngState): number {
  return nextU32(s) / 4294967296
}

/** Integer in [min, max] inclusive. */
export function nextInt(s: RngState, min: number, max: number): number {
  return min + Math.floor(nextFloat(s) * (max - min + 1))
}

export function chance(s: RngState, p: number): boolean {
  return nextFloat(s) < p
}

export function pick<T>(s: RngState, items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick from empty list')
  return items[Math.floor(nextFloat(s) * items.length)] as T
}
