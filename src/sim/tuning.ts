// Every balance number in one place (design.md, Decision 13). Specs only fix relationships
// between these numbers; tuning.test.ts checks those relationships.

export const TICK_HZ = 20
export const secs = (s: number): number => Math.round(s * TICK_HZ)

export type ItemKind =
  | 'log' | 'plank' | 'sawdust' | 'sapling' | 'stone' | 'bench' | 'birdhouse' | 'fence'
  // Production chains and the visitor menu (visitors-and-chains, Decision 1)
  | 'wheat' | 'bread' | 'apple' | 'applePie' | 'lantern' | 'flowerPot'

export const ITEMS: Record<ItemKind, { name: string; price: number | null }> = {
  log: { name: 'Log', price: 1 },
  plank: { name: 'Plank', price: 3 },
  sawdust: { name: 'Sawdust', price: null },
  sapling: { name: 'Sapling', price: null },
  stone: { name: 'Stone', price: 1 },
  bench: { name: 'Bench', price: 14 },
  birdhouse: { name: 'Birdhouse', price: 18 },
  fence: { name: 'Fence', price: 9 },
  wheat: { name: 'Wheat', price: 1 },
  bread: { name: 'Bread', price: 5 },
  apple: { name: 'Apple', price: 2 },
  applePie: { name: 'Apple pie', price: 12 },
  lantern: { name: 'Lantern', price: 14 },
  flowerPot: { name: 'Flower pot', price: 10 },
}

/** What visitors shop for. Keepers keep these for visitors rather than selling them to the market. */
export const VISITOR_MENU: readonly ItemKind[] = ['bread', 'applePie', 'birdhouse', 'lantern', 'flowerPot']

/** What a visitor pays: half as much again as the plain price, rounded up (economy spec, Tourist price). */
export function touristPrice(item: ItemKind): number | null {
  const p = ITEMS[item].price
  return p === null ? null : Math.ceil(p * 1.5)
}

export const TUNING = {
  // Player
  playerSpeed: 3.4, // tiles per second on grass
  pathSpeedMultiplier: 1.6, // paths are this much faster (also the pathfinding weight, Decision 8)
  pathSpeedMultiplierUpgraded: 2.0, // with Comfort tier 2's faster paths (new-game-progression, Decision 9)
  autoPickupRadius: 0.5, // Industry tier 2: walking this close to a pile picks it up
  /** How far a player walks from a pile they dropped before walking over it picks it up again. */
  autoPickupClearRadius: 1.5,
  playerRadius: 0.28,
  interactReach: 1.7, // tiles from player centre
  guestReachSlack: 0.25, // extra reach for co-op guests' targeted actions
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
  courierCarry: 20, // most a carrier holds; also the size of one delivery
  napTicks: secs(20), // scheduled nap length, fitted inside the daily slack
  dailyActionCap: 160, // work actions per day; the workday allows ~220, so quirks fit in the slack

  // Workplaces (workplaces spec; design.md, Decisions 3-4)
  demandWindowSecs: 30, // workload is averaged over about this long
  foresterRadius: 8,
  foresterMaxTrees: 12, // trees counted towards a hut's workload
  foresterCarryLogs: 12, // a forester takes logs to the hut once carrying this many
  hutOutSlots: 4,
  perWorker: { forester: 4, sawyer: 20, keeper: 20, courier: 2, farmer: 1, baker: 10, crafter: 10 } as Record<WorkRole, number>,
  workloadCap: 40, // sawmill and stall workload ceiling

  // Deliveries (deliveries spec; design.md, Decisions 8-9)
  sawmillWantLogs: 20, // a staffed sawmill asks for logs while it holds fewer
  stallStockTarget: 20, // a staffed stall asks for each ticked item while it holds fewer
  storeAt: 20, // a workplace output this full asks to be stored
  courierFallbackSecs: { default: 30, min: 10, max: 120 },

  // Day/night
  dayTicks: secs(8 * 60),
  dawnAt: 0.2,
  duskAt: 0.75,

  // Notebook
  notebookRewardSmall: 8,
  notebookRewardMedium: 16,
  // Bar points a goal adds to its bar when claimed (design.md, Decision 6)
  notebookBoostSmall: 10,
  notebookBoostMedium: 15,

  // Recipe workplaces (visitors-and-chains, Decision 2)
  recipeInputTarget: 20, // a staffed recipe workplace keeps up to this many of each input
  recipeStoreAt: 10, // its output asks to be stored once it holds this many
  recipeOutSlots: 4,
  recipeInSlots: 6,

  // Visitors (visitors-and-chains, Decision 4)
  visitorIntervalSecs: 35, // per gateway at Tourism tier 0; divided by (1 + visitorTierSpeedup x tier)
  visitorTierSpeedup: 0.15,
  visitorJitter: 0.2,
  visitorSpeed: 2.4,
  visitorRestTicks: secs(6),
  visitorPatienceTicks: secs(10), // how long a visitor waits at a stall for its keeper to be there
  visitorRestRadius: 5, // rest by a bench, lamp or decoration this close to the square
  visitorMaxStayHours: 3, // safety limit, in in-game hours
  trainEveryHours: 3,
  trainGroup: 4,
  visitorArriveFrom: 0.02, // after dawn
  visitorArriveUntil: 0.04, // before dusk
  eveningHours: 2 / 24, // Comfort tier 6: open this long after dusk (a fraction of the day)
  eveningLampRadius: 4,
  maxVisitors: { default: 8, min: 0, max: 20 },
  keepLevel: { default: 40, min: 10, max: 99 },

  // Paths and flowerbeds
  pathCost: { stone: 1 } as Partial<Record<ItemKind, number>>,
  flowerbedCost: { plank: 1, sapling: 1 } as Partial<Record<ItemKind, number>>,
}

export type WorkRole = 'forester' | 'sawyer' | 'keeper' | 'courier' | 'farmer' | 'baker' | 'crafter'

/** Coins earned by selling one log, versus processing it into planks first. */
export function coinsPerLogRaw(): number {
  return ITEMS.log.price ?? 0
}

export function coinsPerLogAsPlanks(): number {
  return (ITEMS.plank.price ?? 0) * TUNING.planksPerLog
}
