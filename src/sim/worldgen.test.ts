import { describe, expect, it } from 'vitest'
import { defaultSettings, newGame, serialize, Terrain, type MapSize } from './index'
import { countReachableTrees, MIN_REACHABLE_TREES, SPAWN_CLEAR_RADIUS } from './worldgen'
import { tileIndex } from './world'

const sizes: MapSize[] = ['small', 'medium', 'large']

describe('world generation', () => {
  it('same seed and size reproduce the identical map', () => {
    const a = newGame({ ...defaultSettings('MAPLE-42'), size: 'medium' })
    const b = newGame({ ...defaultSettings('MAPLE-42'), size: 'medium' })
    expect(serialize(a)).toBe(serialize(b))
  })

  it('different seeds give different maps', () => {
    const a = newGame(defaultSettings('MAPLE-42'))
    const b = newGame(defaultSettings('MAPLE-43'))
    expect(a.map.terrain.join('')).not.toBe(b.map.terrain.join(''))
  })

  it('sizes map to small 64², medium 96², large 128²', () => {
    expect(newGame({ ...defaultSettings('S'), size: 'small' }).map.w).toBe(64)
    expect(newGame({ ...defaultSettings('S'), size: 'medium' }).map.w).toBe(96)
    expect(newGame({ ...defaultSettings('S'), size: 'large' }).map.w).toBe(128)
  })

  it('across 200 random seeds: water, forests and rocks exist, and spawn is clear with enough reachable trees', () => {
    for (let i = 0; i < 200; i++) {
      const size = sizes[i % 3] as MapSize
      const s = newGame({ ...defaultSettings(`SEED-${i * 7919}`), size })
      const label = `seed ${i} (${size})`
      expect(s.map.terrain.includes(Terrain.Water), `${label} water`).toBe(true)
      const kinds = Object.values(s.entities).map((e) => e.kind)
      expect(kinds.filter((k) => k === 'tree').length, `${label} trees`).toBeGreaterThan(40)
      expect(kinds.filter((k) => k === 'rock').length, `${label} rocks`).toBeGreaterThanOrEqual(3)
      // Spawn tile and clearing are free, dry land.
      for (let dz = -SPAWN_CLEAR_RADIUS; dz <= SPAWN_CLEAR_RADIUS; dz++) {
        for (let dx = -SPAWN_CLEAR_RADIUS; dx <= SPAWN_CLEAR_RADIUS; dx++) {
          if (Math.hypot(dx, dz) > SPAWN_CLEAR_RADIUS) continue
          const ti = tileIndex(s, s.map.spawnX + dx, s.map.spawnZ + dz)
          expect(s.map.terrain[ti], `${label} clearing water`).not.toBe(Terrain.Water)
          expect(s.map.occupant[ti], `${label} clearing occupant`).toBe('')
        }
      }
      expect(countReachableTrees(s), `${label} reachable trees`).toBeGreaterThanOrEqual(MIN_REACHABLE_TREES)
    }
  })

  it('every tile is walkable ground or water at a single height (flat map)', () => {
    const s = newGame(defaultSettings('FLAT'))
    for (const v of s.map.terrain) expect([Terrain.Grass, Terrain.Sand, Terrain.Water, Terrain.Meadow]).toContain(v)
  })
})
