// Seeded value noise (design.md, Decision 10). Pure functions of (seed, x, y), no global state.

function hash2(seed: number, x: number, y: number): number {
  let h = seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

const smooth = (t: number) => t * t * (3 - 2 * t)

/** Value noise in [0, 1) with lattice spacing 1. */
export function valueNoise(seed: number, x: number, y: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const tx = smooth(x - xi)
  const ty = smooth(y - yi)
  const a = hash2(seed, xi, yi)
  const b = hash2(seed, xi + 1, yi)
  const c = hash2(seed, xi, yi + 1)
  const d = hash2(seed, xi + 1, yi + 1)
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty
}

/** Fractal value noise in [0, 1): `octaves` layers, base frequency 1/scale. */
export function fbm(seed: number, x: number, y: number, scale: number, octaves = 3): number {
  let amp = 1
  let freq = 1 / scale
  let sum = 0
  let norm = 0
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(seed + o * 1013, x * freq, y * freq)
    norm += amp
    amp *= 0.5
    freq *= 2
  }
  return sum / norm
}

/** Per-tile hash in [0, 1) for cosmetic scatter (flowers, variants). */
export function tileHash(seed: number, x: number, y: number): number {
  return hash2(seed ^ 0x5bd1e995, x, y)
}
