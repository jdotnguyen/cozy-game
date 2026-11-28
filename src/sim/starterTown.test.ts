// Starter-town spec (tasks 3.1 and 3.2).
import { describe, expect, it } from 'vitest'
import { BUILDINGS, rotatedSize } from './buildings'
import { GOALS, visibleGoals } from './features/notebook'
import { tierOf } from './features/progression'
import { createSim, defaultSettings, newGame, serialize } from './index'
import { approachTiles, findPath } from './path'
import { townSquare } from './square'
import { findStarterPlacement, NO_ROOM_NOTICE, placeStarterTown, STARTER_LAYOUTS } from './starterTown'
import { TICK_HZ } from './tuning'
import { BARS, Floor, Terrain, type BuildingEntity, type BuildingType, type GameState, type MapSize, type ResidentEntity } from './types'
import { isOwned, tileIndex } from './world'

const starter = (seed: string, size: MapSize = 'medium') => newGame({ ...defaultSettings(seed), size, starterTown: true })

const buildings = (s: GameState) => Object.values(s.entities).filter((e): e is BuildingEntity => e.kind === 'building' && e.type !== 'townSquare')
const residents = (s: GameState) => Object.values(s.entities).filter((e): e is ResidentEntity => e.kind === 'resident')

const EXPECTED: Partial<Record<BuildingType, number>> = {
  cottage: 2, foresterHut: 1, sawmill: 1, marketStall: 1, courierPost: 1, requestBoard: 1, crate: 1, lamp: 2, bench: 2,
}

function counts(s: GameState): Partial<Record<BuildingType, number>> {
  const out: Partial<Record<BuildingType, number>> = {}
  for (const b of buildings(s)) out[b.type] = (out[b.type] ?? 0) + 1
  return out
}

describe('starter town', () => {
  it('every layout has the starter-town contents', () => {
    for (const layout of STARTER_LAYOUTS) {
      const c: Partial<Record<BuildingType, number>> = {}
      for (const piece of layout.pieces) c[piece.type] = (c[piece.type] ?? 0) + 1
      expect(c, layout.name).toEqual(EXPECTED)
    }
  })

  it('Day one: the buildings stand beside the square, 2 residents live in the cottages, the mayor is at spawn', () => {
    const s = starter('DAY-ONE')
    expect(s.settings.starterTown).toBe(true)
    expect(counts(s)).toEqual(EXPECTED)
    const homes = buildings(s).filter((b) => b.type === 'cottage')
    const rs = residents(s)
    expect(rs).toHaveLength(2)
    for (const r of rs) {
      expect(homes.map((h) => h.id)).toContain(r.homeId)
      expect(r.workplaceId).toBeNull()
    }
    for (const h of homes) expect(h.homeOf).toHaveLength(1)
    const p = s.players.p1!
    expect([p.x, p.z]).toEqual([s.map.spawnX + 0.5, s.map.spawnZ + 0.5])
    // Every building is close to the square.
    const sq = townSquare(s)!
    for (const b of buildings(s)) expect(Math.max(Math.abs(b.x - sq.x), Math.abs(b.z - sq.z)), b.type).toBeLessThanOrEqual(16)
    expect(s.map.floor.filter((f) => f === Floor.Path).length).toBeGreaterThan(10)
  })

  it('Same seed, same town', () => {
    expect(serialize(starter('SAME-1'))).toBe(serialize(starter('SAME-1')))
  })

  it('different seeds use different layouts', () => {
    const names = new Set<string>()
    for (let i = 0; i < 20; i++) names.add(findStarterPlacement(newGame({ ...defaultSettings(`LAYOUT-${i}`), starterTown: false }))!.layout.name)
    expect(names.size).toBe(STARTER_LAYOUTS.length)
  })

  for (const size of ['small', 'medium', 'large'] as MapSize[]) {
    it(`Fits every seed (${size}): on owned dry land, with the mayor, the square and the road not blocked, and joined up by its paths`, () => {
      for (let i = 0; i < 50; i++) {
        const s = starter(`FIT-${size}-${i}`, size)
        expect(s.settings.starterTown, `seed ${i}`).toBe(true)
        expect(counts(s), `seed ${i}`).toEqual(EXPECTED)
        for (const b of buildings(s)) {
          for (let dz = 0; dz < b.d; dz++) for (let dx = 0; dx < b.w; dx++) {
            expect(isOwned(s, b.x + dx, b.z + dz), `seed ${i} ${b.type} owned`).toBe(true)
            expect(s.map.terrain[tileIndex(s, b.x + dx, b.z + dz)], `seed ${i} ${b.type} dry`).not.toBe(Terrain.Water)
          }
        }
        // From spawn: the square, the road's entry and every building can be reached.
        const { spawnX: sx, spawnZ: sz } = s.map
        const sq = townSquare(s)!
        expect(findPath(s, sx, sz, approachTiles(s, sq.x, sq.z, sq.w, sq.d)), `seed ${i} square`).not.toBeNull()
        if (s.town.roadEntry !== null) expect(findPath(s, sx, sz, [s.town.roadEntry]), `seed ${i} road`).not.toBeNull()
        for (const b of buildings(s)) expect(findPath(s, sx, sz, approachTiles(s, b.x, b.z, b.w, b.d)), `seed ${i} ${b.type}`).not.toBeNull()
        expectJoinedUp(s, `${size} seed ${i}`)
      }
    }, 120_000)
  }

  it('No room: with water all around the square, the town starts empty and says so', () => {
    const s = newGame({ ...defaultSettings('ISLAND'), starterTown: false })
    const sq = townSquare(s)!
    for (let i = 0; i < s.map.terrain.length; i++) {
      const x = i % s.map.w
      const z = Math.floor(i / s.map.w)
      if (Math.abs(x - (sq.x + 1)) <= 4 && Math.abs(z - (sq.z + 1)) <= 4) continue
      s.map.terrain[i] = Terrain.Water
    }
    s.settings.starterTown = true
    expect(placeStarterTown(s)).toBe(false)
    expect(s.settings.starterTown).toBe(false)
    expect(buildings(s)).toEqual([])
    expect(residents(s)).toEqual([])
    const sim = createSim(s)
    sim.tick()
    expect(sim.drainEvents()).toContainEqual({ type: 'notice', playerId: null, text: NO_ROOM_NOTICE })
    sim.tick()
    expect(sim.drainEvents().some((e) => e.type === 'notice' && e.text === NO_ROOM_NOTICE)).toBe(false)
  })

  it('Toggle off: only the square and the road, as before', () => {
    const s = newGame({ ...defaultSettings('OFF-1'), starterTown: false })
    expect(buildings(s)).toEqual([])
    expect(s.map.floor.some((f) => f === Floor.Path)).toBe(false)
  })

  it('Cottage already unlocked: the cottage, forester’s hut, courier post and crate are in the build menu', () => {
    const s = starter('UNLOCKED')
    for (const type of ['cottage', 'foresterHut', 'courierPost', 'crate', 'carpentryBench', 'townhouse'] as BuildingType[]) {
      expect(s.unlockedBuildings, type).toContain(type)
    }
    expect(s.unlockedBuildings).not.toContain('townSquare')
    for (const type of s.unlockedBuildings) expect(BUILDINGS[type].unlock).not.toBe('never')
  })

  it('starter buildings don’t complete "build a …" goals, and those goals are skipped', () => {
    const s = starter('GOALS')
    expect(s.notebook.stats['built:sawmill']).toBeUndefined()
    const shown = visibleGoals(s).map((g) => g.id)
    expect(shown[0]).toBe('chopLogs')
    for (const g of GOALS.filter((x) => x.starterBuilt)) expect(shown).not.toContain(g.id)
  })

  it('Tiers are earned: every bar shows some progress and none has reached tier 1', () => {
    for (let i = 0; i < 20; i++) {
      const s = starter(`TIERS-${i}`)
      for (const bar of BARS) {
        expect(s.progress.best[bar], `seed ${i} ${bar}`).toBeGreaterThan(0)
        expect(tierOf(s.progress.best[bar]), `seed ${i} ${bar} = ${s.progress.best[bar]}`).toBe(0)
      }
    }
  })

  it('Hired on their own: both residents have workplaces within 60 seconds, with no input', () => {
    for (let i = 0; i < 10; i++) {
      const s = starter(`HIRED-${i}`)
      const sim = createSim(s)
      for (let t = 0; t < 60 * TICK_HZ; t++) sim.tick()
      for (const r of residents(s)) expect(r.workplaceId, `seed ${i} ${r.name}`).not.toBeNull()
    }
  }, 120_000)
})

// ---------------------------------------------------------------------------------------------
// connected-paths: starter buildings face a path, and the starter paths form one network.

/** The tiles just outside a footprint on the side its rotation faces (0 +z, 1 -x, 2 -z, 3 +x). */
function frontTiles(x: number, z: number, w: number, d: number, rot: number): [number, number][] {
  const out: [number, number][] = []
  if (rot === 0) for (let i = 0; i < w; i++) out.push([x + i, z + d])
  if (rot === 2) for (let i = 0; i < w; i++) out.push([x + i, z - 1])
  if (rot === 1) for (let i = 0; i < d; i++) out.push([x - 1, z + i])
  if (rot === 3) for (let i = 0; i < d; i++) out.push([x + w, z + i])
  return out
}

/** Pieces with no front to face: lamps light all round. */
const NO_FRONT = new Set<BuildingType>(['lamp'])

/** Is a set of tiles one 4-connected group? */
function oneGroup(tiles: [number, number][]): boolean {
  if (!tiles.length) return false
  const key = (x: number, z: number) => `${x},${z}`
  const all = new Set(tiles.map(([x, z]) => key(x, z)))
  const seen = new Set<string>([key(...tiles[0]!)])
  const todo = [tiles[0]!]
  while (todo.length) {
    const [x, z] = todo.pop()!
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(x + dx!, z + dz!)
      if (all.has(k) && !seen.has(k)) { seen.add(k); todo.push([x + dx!, z + dz!]) }
    }
  }
  return seen.size === all.size
}

describe('starter layouts join up (connected-paths)', () => {
  it('in each layout’s own frame, every building except lamps faces a path', () => {
    const bad: string[] = []
    for (const layout of STARTER_LAYOUTS) {
      const paths = new Set(layout.paths.map(([x, z]) => `${x},${z}`))
      // Only paths count here: a sideways shift moves the layout along the square, so the square's side
      // isn't in front of the same pieces in every fitting (the world check covers the square).
      const reached = ([x, z]: [number, number]) => paths.has(`${x},${z}`)
      for (const piece of layout.pieces) {
        if (NO_FRONT.has(piece.type)) continue
        const [w, d] = rotatedSize(piece.type, piece.rot)
        if (!frontTiles(piece.x, piece.z, w, d, piece.rot).some(reached)) bad.push(`${layout.name} ${piece.type} at ${piece.x},${piece.z}`)
      }
    }
    expect(bad).toEqual([])
  })

  it('in each layout’s own frame, the paths are one network that reaches the square', () => {
    for (const layout of STARTER_LAYOUTS) {
      expect(oneGroup(layout.paths), layout.name).toBe(true)
      expect(layout.paths.some(([x, z]) => z === 0 && x >= 6 && x <= 8), layout.name).toBe(true)
    }
  })
})

/**
 * In a real town: every placed starter building (except lamps) faces a path, road or square tile,
 * and the town's paths are one network touching the square. Run on every seed of "Fits every seed".
 */
function expectJoinedUp(s: GameState, label: string): void {
  const sq = townSquare(s)!
  const reached = ([x, z]: [number, number]) => {
    if (x < 0 || z < 0 || x >= s.map.w || z >= s.map.h) return false
    const i = tileIndex(s, x, z)
    return s.map.floor[i] === Floor.Path || s.map.floor[i] === Floor.Road || s.map.occupant[i] === sq.id
  }
  for (const b of buildings(s)) {
    if (NO_FRONT.has(b.type)) continue
    expect(frontTiles(b.x, b.z, b.w, b.d, b.rot).some(reached), `${label} ${b.type} at ${b.x},${b.z} r${b.rot}`).toBe(true)
  }
  const paths: [number, number][] = []
  s.map.floor.forEach((f, i) => { if (f === Floor.Path) paths.push([i % s.map.w, Math.floor(i / s.map.w)]) })
  expect(oneGroup(paths), `${label} one network`).toBe(true)
  const touchesSquare = paths.some(([x, z]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => {
    const nx = x + dx!
    const nz = z + dz!
    return nx >= 0 && nz >= 0 && nx < s.map.w && nz < s.map.h && s.map.occupant[tileIndex(s, nx, nz)] === sq.id
  }))
  expect(touchesSquare, `${label} touches the square`).toBe(true)
}
