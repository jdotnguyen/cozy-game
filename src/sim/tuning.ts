// Every balance number in one place (design.md, Decision 13). Specs only fix relationships
// between these numbers; tuning.test.ts checks those relationships.

export const TICK_HZ = 20
export const secs = (s: number): number => Math.round(s * TICK_HZ)

export type ItemKind = 'log' | 'plank' | 'sawdust' | 'sapling' | 'stone' | 'bench' | 'birdhouse' | 'fence'

export const ITEMS: Record<ItemKind, { name: string; price: number | null; charm?: number }> = {
  log: { name: 'Log', price: 1 },
  plank: { name: 'Plank', price: 3 },
  sawdust: { name: 'Sawdust', price: null },
  sapling: { name: 'Sapling', price: null },
  stone: { name: 'Stone', price: 1 },
  bench: { name: 'Bench', price: 14, charm: 5 },
  birdhouse: { name: 'Birdhouse', price: 18, charm: 6 },
  fence: { name: 'Fence', price: 9, charm: 2 },
}

export const TUNING = {
  // Player
  playerSpeed: 3.4, // tiles per second on grass
  pathSpeedMultiplier: 1.6, // paths are this much faster (also the pathfinding weight, Decision 8)
  playerRadius: 0.28,
  interactReach: 1.7, // tiles from player centre
  actionCooldownTicks: secs(0.35),

  // Inventory
  backpackSlots: 8,
  stackSize: 99,
  crateSlots: 12,
  shedSlots: 24,

  // Trees and rocks
  chopsPerTree: 3,
  logsPerTree: 3,
  saplingDropChance: 0.4,
  stumpRegrowTicks: secs(180), // stump -> tree
  stumpSaplingStageAt: 0.5, // fraction of regrowth after which the stump shows as a sapling
  plantedSaplingGrowTicks: secs(90), // planted sapling -> tree (faster than a stump regrows)
  hitsPerStone: 2,

  // Sawmill: 1 log -> 2 planks + 1 sawdust
  sawmillTicksPerLog: secs(3),
  planksPerLog: 2,
  sawdustPerLog: 1,
  sawmillInputCap: 99,
  sawmillOutputCap: 99,

  // Carpentry
  recipes: {
    bench: { planks: 3, ticks: secs(4) },
    birdhouse: { planks: 4, ticks: secs(5) },
    fence: { planks: 2, ticks: secs(2) },
  } as Record<'bench' | 'birdhouse' | 'fence', { planks: number; ticks: number }>,

  // Land
  areaSize: 16,
  startAreasAcross: 2, // starting claim is 2x2 areas
  landBasePrice: 40,
  landPriceStep: 30, // each purchase raises the next price

  // Request board
  maxRequests: 3,
  requestRefillTicks: secs(45),
  requestRewardMultiplier: 1.6, // reward vs the items' plain sell value

  // Workers
  workerSpeed: 2.6,
  workerActionTicks: secs(1.2), // time per chop/plant/handover
  demonstrationsToLearn: { chopper: 3, planter: 2, courier: 3, stallKeeper: 2 } as Record<JobKind, number>,
  watchRadius: 9,
  courierCarry: 20,
  workAreaMaxTiles: 400,
  napTicks: secs(20), // scheduled nap length, fitted inside the daily slack (Decision 9)
  workerDailyActionBudget: 0.8, // fraction of the day a worker spends working; quirks use the rest

  // Day/night
  dayTicks: secs(8 * 60),
  dawnAt: 0.2,
  duskAt: 0.75,

  // Notebook
  notebookRewardSmall: 10,
  notebookRewardMedium: 20,

  // Paths and flowerbeds
  pathCost: { stone: 1 } as Partial<Record<ItemKind, number>>,
  flowerbedCost: { plank: 1, sapling: 1 } as Partial<Record<ItemKind, number>>,
  flowerbedCharm: 3,
}

export type JobKind = 'chopper' | 'planter' | 'courier' | 'stallKeeper'

/** Coins earned by selling one log, versus processing it into planks first. */
export function coinsPerLogRaw(): number {
  return ITEMS.log.price ?? 0
}

export function coinsPerLogAsPlanks(): number {
  return (ITEMS.plank.price ?? 0) * TUNING.planksPerLog
}
