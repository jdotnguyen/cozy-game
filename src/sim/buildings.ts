import { decorDef } from './decor'
import type { BuildingType, DecorId, ItemKind, RecipeId, WorkRole } from './types'

export interface BuildingDef {
  name: string
  /** Footprint (w, d) in tiles at rotation 0. */
  size: readonly [number, number]
  /** Materials delivered to the blueprint. Decorations cost the crafted item itself and skip blueprints. */
  cost: Partial<Record<ItemKind, number>>
  /** Construction animation length (ticks) once materials are in. */
  buildTicks: number
  /** Placed directly from the backpack (crafted decorations, no blueprint). */
  decoration?: ItemKind
  storageSlots?: number
  /** Blocks walking. Decorations like fences and benches are solid too; everything here is solid. */
  solid: boolean
  /**
   * Locked until this condition holds (see unlocks in sim). 'never': not buildable (the Town Square).
   * 'reward': unlocked by the bar tier whose reward it is (town-progression spec, Reward buildings).
   */
  unlock: 'start' | 'firstSawmill' | 'firstSale' | 'firstCottage' | 'carpentry' | 'reward' | 'never'
  /** Recipe workplaces: what it can make, the first being the default (production-chains spec). */
  recipes?: RecipeId[]
  /** A visitor gateway (visitors spec). */
  gateway?: boolean
  /** Only one per town (the shuttle stop and the train station). */
  onePerTown?: boolean
  /** Workplaces: what staff do and how many slots there are. */
  workplace?: { role: WorkRole; slots: number }
  /** Homes: how many residents live here. */
  home?: { residents: number }
}

const t = (s: number) => Math.round(s * 20)

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  sawmill: { name: 'Sawmill', size: [2, 2], cost: { log: 10 }, buildTicks: t(2), solid: true, unlock: 'start', workplace: { role: 'sawyer', slots: 1 } },
  marketStall: { name: 'Market stall', size: [2, 2], cost: { log: 6 }, buildTicks: t(2), solid: true, unlock: 'start', storageSlots: 8, workplace: { role: 'keeper', slots: 1 } },
  crate: { name: 'Storage crate', size: [1, 1], cost: { log: 4 }, buildTicks: t(1), solid: true, unlock: 'start', storageSlots: 12 },
  cottage: { name: 'Cottage', size: [3, 3], cost: { plank: 16, stone: 4 }, buildTicks: t(3), solid: true, unlock: 'firstSale', home: { residents: 1 } },
  carpentryBench: { name: 'Carpentry bench', size: [2, 1], cost: { plank: 8 }, buildTicks: t(2), solid: true, unlock: 'firstSawmill' },
  requestBoard: { name: 'Request board', size: [1, 1], cost: { plank: 4 }, buildTicks: t(1), solid: true, unlock: 'carpentry' },
  storageShed: { name: 'Storage shed', size: [2, 2], cost: { plank: 14, stone: 2 }, buildTicks: t(2), solid: true, unlock: 'firstCottage', storageSlots: 24 },
  lamp: { name: 'Lamp', size: [1, 1], cost: { plank: 2, stone: 1 }, buildTicks: t(1), solid: true, unlock: 'firstSawmill' },
  bench: { name: 'Bench', size: [1, 1], cost: {}, buildTicks: 0, solid: true, unlock: 'carpentry', decoration: 'bench' },
  birdhouse: { name: 'Birdhouse', size: [1, 1], cost: {}, buildTicks: 0, solid: true, unlock: 'carpentry', decoration: 'birdhouse' },
  fence: { name: 'Fence', size: [1, 1], cost: {}, buildTicks: 0, solid: true, unlock: 'carpentry', decoration: 'fence' },
  foresterHut: { name: 'Forester’s hut', size: [2, 2], cost: { log: 12 }, buildTicks: t(2), solid: true, unlock: 'firstCottage', workplace: { role: 'forester', slots: 2 } },
  courierPost: { name: 'Courier post', size: [2, 2], cost: { plank: 12, stone: 2 }, buildTicks: t(2), solid: true, unlock: 'firstCottage', workplace: { role: 'courier', slots: 3 } },
  townhouse: { name: 'Townhouse', size: [4, 3], cost: { plank: 30, stone: 8 }, buildTicks: t(4), solid: true, unlock: 'firstCottage', home: { residents: 2 } },
  // visitors-and-chains (Decision 3)
  wheatField: { name: 'Wheat field', size: [3, 3], cost: { plank: 6 }, buildTicks: t(2), solid: true, unlock: 'firstSale', workplace: { role: 'farmer', slots: 1 }, recipes: ['wheat'] },
  bakery: { name: 'Bakery', size: [2, 2], cost: { plank: 14, stone: 4 }, buildTicks: t(3), solid: true, unlock: 'firstSale', workplace: { role: 'baker', slots: 1 }, recipes: ['bread', 'applePie'] },
  orchard: { name: 'Orchard', size: [3, 3], cost: { plank: 8, sapling: 4 }, buildTicks: t(2), solid: true, unlock: 'reward', workplace: { role: 'farmer', slots: 1 }, recipes: ['apples'] },
  craftWorkshop: { name: 'Craft workshop', size: [3, 2], cost: { plank: 16, stone: 6 }, buildTicks: t(3), solid: true, unlock: 'reward', workplace: { role: 'crafter', slots: 2 }, recipes: ['lantern', 'flowerPot', 'birdhouse'] },
  familyHouse: { name: 'Family house', size: [4, 4], cost: { plank: 40, stone: 12 }, buildTicks: t(5), solid: true, unlock: 'reward', home: { residents: 3 } },
  warehouse: { name: 'Warehouse', size: [4, 3], cost: { plank: 30, stone: 10 }, buildTicks: t(4), solid: true, unlock: 'reward', storageSlots: 48 },
  shuttleStop: { name: 'Shuttle stop', size: [2, 1], cost: { plank: 6, stone: 4 }, buildTicks: t(2), solid: true, unlock: 'reward', gateway: true, onePerTown: true },
  trainStation: { name: 'Train station', size: [5, 3], cost: { plank: 50, stone: 20 }, buildTicks: t(5), solid: true, unlock: 'reward', gateway: true, onePerTown: true },
  // Walkable plaza: one per town, placed by generation and moved with the move tool, never built.
  townSquare: { name: 'Town Square', size: [3, 3], cost: {}, buildTicks: 0, solid: false, unlock: 'never' },
  // Decoration pieces: one type, the piece (footprint, solidity, price, model) comes from DECOR. Placed with
  // placeDecoration, never from this menu.
  decor: { name: 'Decoration', size: [1, 1], cost: {}, buildTicks: 0, solid: true, unlock: 'never' },
}

export const BUILD_MENU: BuildingType[] = [
  'sawmill', 'marketStall', 'crate', 'carpentryBench', 'cottage', 'foresterHut', 'courierPost', 'townhouse', 'requestBoard', 'storageShed',
  'lamp', 'bench', 'birdhouse', 'fence',
  'wheatField', 'bakery', 'orchard', 'craftWorkshop', 'familyHouse', 'warehouse', 'shuttleStop', 'trainStation',
]

export const isWorkplace = (type: BuildingType): boolean => !!BUILDINGS[type].workplace
export const isHome = (type: BuildingType): boolean => !!BUILDINGS[type].home

/** Footprint at rotation 0. Decoration pieces have their own (`decor` names the piece). */
export function baseSize(type: BuildingType, decor?: DecorId): readonly [number, number] {
  const piece = type === 'decor' && decor ? decorDef(decor) : undefined
  return piece ? piece.size : BUILDINGS[type].size
}

/** Rotated footprint size. Odd rotations swap width and depth. */
export function rotatedSize(type: BuildingType, rot: number, decor?: DecorId): [number, number] {
  const [w, d] = baseSize(type, decor)
  return rot % 2 === 1 ? [d, w] : [w, d]
}
