// Creating a fresh town from settings.
import { BUILDINGS } from './buildings'
import { emptySlots } from './inventory'
import { createRng, hashString } from './rng'
import { TUNING } from './tuning'
import { BARS, type Bar, type BuildingType, type GameState, type Player, type PlayerId, type ProgressState, type TownRules, type VisitorsState, type WorldSettings } from './types'
import { generateWorld } from './worldgen'
import { syncProgressQuietly } from './features/progression'
import { scheduleVisitors } from './features/visitors'
import { placeStarterTown } from './starterTown'

export const LOCAL_PLAYER: PlayerId = 'p1'

export const MAP_SIZES = { small: 64, medium: 96, large: 128 } as const

/** No visitors yet; the first arrivals are scheduled on the first whole second (visitors spec). */
export function emptyVisitors(): VisitorsState {
  return { next: {}, day: 0, today: 0, servedToday: 0 }
}

export function defaultRules(): TownRules {
  return {
    courierFallbackSecs: TUNING.courierFallbackSecs.default, morningRebalance: true,
    maxVisitors: TUNING.maxVisitors.default, keepLevel: TUNING.keepLevel.default,
  }
}

export function defaultSettings(seed: string): WorldSettings {
  return {
    seed, size: 'medium', everythingUnlocked: false, starterTown: false, notebookHidden: false, playerCharacter: 'characterFemaleA', townName: 'Cozy Town',
    rules: defaultRules(),
  }
}

export function createPlayer(id: PlayerId, character: string, x: number, z: number): Player {
  return {
    id, character, x, z, facing: 0, moveX: 0, moveY: 0, moving: false,
    backpack: emptySlots(TUNING.backpackSlots), activeSlot: 0, carried: null, cooldown: 0, acting: 0,
  }
}

export function newGame(settings: WorldSettings): GameState {
  const n = MAP_SIZES[settings.size]
  const cols = Math.ceil(n / TUNING.areaSize)
  const s: GameState = {
    formatVersion: 4,
    tick: 0,
    settings: { ...settings, rules: { ...defaultRules(), ...settings.rules } },
    rng: createRng(hashString(settings.seed)),
    map: {
      w: n, h: n,
      terrain: new Array<number>(n * n).fill(0),
      floor: new Array<number>(n * n).fill(0),
      occupant: new Array<string>(n * n).fill(''),
      spawnX: Math.floor(n / 2), spawnZ: Math.floor(n / 2),
    },
    land: { areaSize: TUNING.areaSize, cols, rows: cols, owned: new Array<boolean>(cols * cols).fill(false), purchases: 0 },
    nextId: 1,
    players: {},
    entities: {},
    coins: 0,
    progress: emptyProgress(),
    vacancies: [],
    deliveries: [],
    nextJobId: 1,
    town: { squareId: null, roadEntry: null },
    // "Start with everything unlocked": all land (claimStartingLand) and every building that can be built.
    unlockedBuildings: (Object.keys(BUILDINGS) as BuildingType[]).filter((b) =>
      BUILDINGS[b].unlock !== 'never' && (settings.everythingUnlocked || BUILDINGS[b].unlock === 'start')),
    notebook: { completed: {}, claimed: {}, stats: {} },
    nextRequestId: 1,
    residentsArrived: 0,
    navVersion: 0,
    visitors: emptyVisitors(),
  }
  generateWorld(s)
  claimStartingLand(s)
  s.players[LOCAL_PLAYER] = createPlayer(LOCAL_PLAYER, settings.playerCharacter, s.map.spawnX + 0.5, s.map.spawnZ + 0.5)
  // The starter town goes in once the mayor stands at spawn (its residents avoid the mayor's look).
  if (s.settings.starterTown) placeStarterTown(s)
  scheduleVisitors(s)
  // The town's bars start at what it already has, with nothing to celebrate (design.md, Decision 11).
  syncProgressQuietly(s)
  return s
}

/** Owns the 2x2 block of areas nearest the spawn point (or everything in sandbox mode). */
export function claimStartingLand(s: GameState): void {
  const { cols, rows, areaSize } = s.land
  if (s.settings.everythingUnlocked) {
    s.land.owned.fill(true)
    return
  }
  const k = TUNING.startAreasAcross
  // Choose the k x k block whose centre is closest to spawn.
  let best = { ax: 0, az: 0, d: Infinity }
  for (let az = 0; az <= rows - k; az++) {
    for (let ax = 0; ax <= cols - k; ax++) {
      const cx = (ax + k / 2) * areaSize
      const cz = (az + k / 2) * areaSize
      const d = Math.hypot(cx - s.map.spawnX, cz - s.map.spawnZ)
      if (d < best.d) best = { ax, az, d }
    }
  }
  for (let dz = 0; dz < k; dz++) for (let dx = 0; dx < k; dx++) s.land.owned[(best.az + dz) * cols + best.ax + dx] = true
}

/** A fresh progress record: every bar at zero, level 1, no stars. */
export function emptyProgress(): ProgressState {
  const zero = () => Object.fromEntries(BARS.map((b) => [b, 0])) as Record<Bar, number>
  return { best: zero(), bonus: zero(), rewarded: zero(), level: 1, stars: 0 }
}
