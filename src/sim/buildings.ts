import type { BuildingType, ItemKind } from './types'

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
  charm?: number
  /** Blocks walking. Decorations like fences and benches are solid too; everything here is solid. */
  solid: boolean
  /** Locked until this condition holds (see unlocks in sim). */
  unlock: 'start' | 'firstSawmill' | 'firstSale' | 'firstCottage' | 'carpentry'
}

const t = (s: number) => Math.round(s * 20)

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  sawmill: { name: 'Sawmill', size: [2, 2], cost: { log: 10 }, buildTicks: t(2), solid: true, unlock: 'start' },
  marketStall: { name: 'Market stall', size: [2, 2], cost: { log: 6 }, buildTicks: t(2), solid: true, unlock: 'start', storageSlots: 8 },
  crate: { name: 'Storage crate', size: [1, 1], cost: { log: 4 }, buildTicks: t(1), solid: true, unlock: 'start', storageSlots: 12 },
  cottage: { name: 'Cottage', size: [3, 3], cost: { plank: 16, stone: 4 }, buildTicks: t(3), solid: true, unlock: 'firstSale' },
  carpentryBench: { name: 'Carpentry bench', size: [2, 1], cost: { plank: 8 }, buildTicks: t(2), solid: true, unlock: 'firstSawmill' },
  requestBoard: { name: 'Request board', size: [1, 1], cost: { plank: 4 }, buildTicks: t(1), solid: true, unlock: 'carpentry' },
  storageShed: { name: 'Storage shed', size: [2, 2], cost: { plank: 14, stone: 2 }, buildTicks: t(2), solid: true, unlock: 'firstCottage', storageSlots: 24 },
  lamp: { name: 'Lamp', size: [1, 1], cost: { plank: 2, stone: 1 }, buildTicks: t(1), solid: true, unlock: 'firstSawmill', charm: 1 },
  bench: { name: 'Bench', size: [1, 1], cost: {}, buildTicks: 0, solid: true, unlock: 'carpentry', decoration: 'bench', charm: 5 },
  birdhouse: { name: 'Birdhouse', size: [1, 1], cost: {}, buildTicks: 0, solid: true, unlock: 'carpentry', decoration: 'birdhouse', charm: 6 },
  fence: { name: 'Fence', size: [1, 1], cost: {}, buildTicks: 0, solid: true, unlock: 'carpentry', decoration: 'fence', charm: 2 },
}

export const BUILD_MENU: BuildingType[] = [
  'sawmill', 'marketStall', 'crate', 'carpentryBench', 'cottage', 'requestBoard', 'storageShed', 'lamp', 'bench', 'birdhouse', 'fence',
]

/** Rotated footprint size. Odd rotations swap width and depth. */
export function rotatedSize(type: BuildingType, rot: number): [number, number] {
  const [w, d] = BUILDINGS[type].size
  return rot % 2 === 1 ? [d, w] : [w, d]
}
