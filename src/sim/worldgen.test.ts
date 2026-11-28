import { describe, expect, it } from 'vitest'
import { defaultSettings, Floor, newGame, serialize, Terrain, type GameState, type MapSize } from './index'
import { townSquare } from './square'
import { countReachableTrees, MIN_REACHABLE_TREES, SPAWN_CLEAR_RADIUS } from './worldgen'
import { inBounds, tileIndex } from './world'

/** Road tiles reachable from the square by stepping between road tiles (4-neighbour). */
function connectedRoad(s: GameState): Set<number> {
  const sq = townSquare(s)!
  const seen = new Set<number>()
  const queue: number[] = []
  for (let z = sq.z - 1; z <= sq.z + sq.d; z++) for (let x = sq.x - 1; x <= sq.x + sq.w; x++) {
    if (!inBounds(s, x, z)) continue
    const i = tileIndex(s, x, z)
    if (s.map.floor[i] === Floor.Road && !seen.has(i)) { seen.add(i); queue.push(i) }
  }
  while (queue.length) {
    const i = queue.pop()!
    const x = i % s.map.w
    const z = (i - x) / s.map.w
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      if (!inBounds(s, x + dx, z + dz)) continue
      const n = tileIndex(s, x + dx, z + dz)
      if (s.map.floor[n] === Floor.Road && !seen.has(n)) { seen.add(n); queue.push(n) }
    }
  }
  return seen
}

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
          // Only the Town Square may sit in the clearing.
          expect(['', s.town.squareId], `${label} clearing occupant`).toContain(s.map.occupant[ti])
        }
      }
      expect(countReachableTrees(s), `${label} reachable trees`).toBeGreaterThanOrEqual(MIN_REACHABLE_TREES)
    }
  })

  it('across 50 seeds and every size: a square near spawn and a road over land to the map edge', () => {
    for (let i = 0; i < 50; i++) {
      const size = sizes[i % 3] as MapSize
      const s = newGame({ ...defaultSettings(`ROAD-${i * 104729}`), size })
      const label = `seed ${i} (${size})`
      const sq = townSquare(s)
      expect(sq, `${label} square`).not.toBeNull()
      expect(sq!.w * sq!.d).toBe(9)
      // Near spawn, but never on the spawn tile.
      expect(Math.hypot(sq!.x + 1.5 - s.map.spawnX, sq!.z + 1.5 - s.map.spawnZ), `${label} near`).toBeLessThan(6)
      expect(s.map.occupant[tileIndex(s, s.map.spawnX, s.map.spawnZ)], `${label} spawn free`).toBe('')
      // The road reaches an edge tile, over land, without trees or rocks on it.
      const entry = s.town.roadEntry
      expect(entry, `${label} entry`).not.toBeNull()
      const ex = entry! % s.map.w
      const ez = Math.floor(entry! / s.map.w)
      expect(ex === 0 || ez === 0 || ex === s.map.w - 1 || ez === s.map.h - 1, `${label} entry on edge`).toBe(true)
      const road = connectedRoad(s)
      expect(road.has(entry!), `${label} connected`).toBe(true)
      for (const t of road) {
        expect(s.map.terrain[t], `${label} road on land`).not.toBe(Terrain.Water)
        expect(s.map.occupant[t], `${label} road clear`).toBe('')
      }
    }
  })

  it('the same seed gives the same square and road', () => {
    const a = newGame(defaultSettings('ROAD-SAME'))
    const b = newGame(defaultSettings('ROAD-SAME'))
    expect(a.town).toEqual(b.town)
    expect(a.map.floor.join('')).toBe(b.map.floor.join(''))
  })

  it('every tile is walkable ground or water at a single height (flat map)', () => {
    const s = newGame(defaultSettings('FLAT'))
    for (const v of s.map.terrain) expect([Terrain.Grass, Terrain.Sand, Terrain.Water, Terrain.Meadow]).toContain(v)
  })
})
