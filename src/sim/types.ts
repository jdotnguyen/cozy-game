// Game state and command types. State is plain JSON-serialisable data (design.md, Decision 2).
import type { RngState } from './rng'
import type { ItemKind, WorkRole } from './tuning'

export type { ItemKind, WorkRole }
export type EntityId = string
export type PlayerId = string

export type MapSize = 'small' | 'medium' | 'large'

export const Terrain = { Grass: 0, Sand: 1, Water: 2, Meadow: 3 } as const
export const Floor = { None: 0, Path: 1, Flowerbed: 2, Road: 3 } as const

export type BuildingType =
  | 'sawmill'
  | 'marketStall'
  | 'carpentryBench'
  | 'cottage'
  | 'crate'
  | 'storageShed'
  | 'requestBoard'
  | 'lamp'
  | 'bench'
  | 'birdhouse'
  | 'fence'
  | 'foresterHut'
  | 'courierPost'
  | 'townhouse'
  | 'townSquare'
  // visitors-and-chains (Decision 3)
  | 'wheatField'
  | 'bakery'
  | 'orchard'
  | 'craftWorkshop'
  | 'familyHouse'
  | 'warehouse'
  | 'shuttleStop'
  | 'trainStation'
  /** Every decoration piece is one building type; the piece is the entity's `decor` (design.md, Decision 4). */
  | 'decor'

/** A decoration piece id (keys of DECOR in features/decorations). */
export type DecorId = string

/** The six town bars (town-progression spec). */
export type Bar = 'comfort' | 'commerce' | 'nature' | 'industry' | 'culture' | 'tourism'
export const BARS: readonly Bar[] = ['comfort', 'commerce', 'nature', 'industry', 'culture', 'tourism']

/** Real unlocks granted by a bar tier (design.md, Decision 9). */
export type AbilityId =
  | 'fasterPaths' | 'manageAnywhere' | 'plantingBrush' | 'autoPickup' | 'copyBuilding' | 'quickTravel'
  | 'eveningHours' | 'autoSell' | 'fasterRegrowth'

/** What a recipe workplace can make (visitors-and-chains, Decision 2). */
export type RecipeId = 'wheat' | 'apples' | 'bread' | 'applePie' | 'lantern' | 'flowerPot' | 'birdhouse'

/** What a bar tier gives (design.md, Decision 3). `later`: a placeholder until a later change ships it. */
export type TierReward =
  | { kind: 'decor'; set: string }
  | { kind: 'ability'; id: AbilityId }
  | { kind: 'building'; type: BuildingType }
  | { kind: 'later'; name: string; change: string }

/** 0..3 quarter turns clockwise. */
export type Rotation = 0 | 1 | 2 | 3

export interface Slot {
  item: ItemKind
  qty: number
}

/** Fixed-length slot array; null = empty slot. */
export type Slots = (Slot | null)[]

export interface WorldSettings {
  seed: string
  size: MapSize
  everythingUnlocked: boolean
  notebookHidden: boolean
  playerCharacter: string
  townName: string
  /** Created with "Start with a small town" (starter-town spec). Older saves are false. */
  starterTown: boolean
  /** "This town" settings (settings spec), changed through setTownSetting. */
  rules: TownRules
}

export interface TownRules {
  /** Seconds a delivery from a workplace waits for a courier before its own staff carry it. */
  courierFallbackSecs: number
  /** Workers the town placed move to where demand is at the start of each workday. */
  morningRebalance: boolean
  /** Most visitors in town at once; 0 turns visitors off (visitors spec). */
  maxVisitors: number
  /** With Auto-sell surplus, stalls sell what storage holds above this (town-progression spec). */
  keepLevel: number
}

export interface Player {
  id: PlayerId
  /** Shown on name tags and in join/leave notices (online-coop). */
  name: string
  /** Left the town: kept with their backpack but out of the world until they rejoin (game-simulation spec). */
  away: boolean
  /** The guest device's random id, used to recognise a rejoining guest; null for the host. */
  key: string | null
  character: string
  x: number
  z: number
  /** Facing angle in radians (0 = +Z). */
  facing: number
  /** Screen-space movement input, each axis in [-1, 1] (y = up the screen). */
  moveX: number
  moveY: number
  moving: boolean
  backpack: Slots
  activeSlot: number
  /** Item last picked up (shown carried). */
  carried: ItemKind | null
  cooldown: number
  /** Ticks remaining of the current interact animation. */
  acting: number
}

export interface TreeEntity {
  id: EntityId
  kind: 'tree'
  x: number
  z: number
  stage: 'tree' | 'stump' | 'sapling'
  hp: number
  /** Ticks left until the next growth stage completes (0 when mature). */
  grow: number
  growTotal: number
  /** Planted saplings grow faster than stumps regrow. */
  planted: boolean
  variant: number
}

export interface RockEntity {
  id: EntityId
  kind: 'rock'
  x: number
  z: number
  variant: number
  hits: number
}

export interface PileEntity {
  id: EntityId
  kind: 'pile'
  x: number
  z: number
  item: ItemKind
  qty: number
  /** Dropped by this player, who won't pick it up by walking over it until they have stepped away. */
  droppedBy?: PlayerId
}

export interface BuildingEntity {
  id: EntityId
  kind: 'building'
  type: BuildingType
  /** Minimum-corner tile of the (rotated) footprint. */
  x: number
  z: number
  rot: Rotation
  w: number
  d: number
  variant: number
  /** Crates, sheds: general storage. Market stall: stock waiting to be sold. */
  storage: Slots
  /** Sawmill state. */
  logsIn: number
  planksOut: number
  sawdust: number
  progress: number
  /** Carpentry: item being crafted for a player. */
  craft: { item: 'bench' | 'birdhouse' | 'fence'; remaining: number; playerId: PlayerId } | null
  /** Homes (cottage, townhouse): residents living here. */
  homeOf: EntityId[]
  /** Workplaces: residents working here, in hiring order. */
  staff: EntityId[]
  /** Workplaces: most staff the player allows (0..slots). */
  staffLimit: number
  /** Workplaces: smoothed workload (workplaces spec, Demand). */
  workload: number
  /** Forester's hut: its output store (logs and saplings). */
  out: Slots
  /** Market stall: the items it sells on its own. */
  sells: ItemKind[]
  /** Market stall, with Auto-sell surplus: items the town stores above its keep level, refreshed each second. */
  autoSells: ItemKind[]
  /** Recipe workplaces: what it is making (null for other buildings). Inputs wait in `storage`, outputs in `out`. */
  recipe: RecipeId | null
  /** Workplaces: today's figure (trees felled, planks sawn, coins taken, deliveries made) and yesterday's. */
  today: number
  yesterday: number
  /** Request board: its open requests. */
  requests: Request[]
  requestRefill: number
  /** Decorations (type 'decor'): which piece this is. */
  decor?: DecorId
}

export interface BlueprintEntity {
  id: EntityId
  kind: 'blueprint'
  type: BuildingType
  x: number
  z: number
  rot: Rotation
  w: number
  d: number
  variant: number
  needed: Partial<Record<ItemKind, number>>
  delivered: Partial<Record<ItemKind, number>>
  /** Ticks of construction animation remaining once all materials are delivered (-1 = still waiting). */
  constructing: number
}

export type Quirk = 'hummer' | 'waver' | 'napper' | 'headCarrier'

export type WorkerAction = 'chop' | 'plant' | 'pickup' | 'deliver'

export type WorkerTask =
  /** Waiting. A non-empty reason shows the idle indicator; retry happens after `wait` ticks. */
  | { t: 'idle'; reason: string; wait: number }
  /** Walking a path toward any of `goals`; recomputed if the nav grid version changes. */
  | { t: 'walk'; path: number[]; step: number; goals: number[]; nav: number; then: WorkerTask }
  | { t: 'act'; targetId: EntityId | null; tile: number; ticks: number; action: WorkerAction }
  | { t: 'nap'; ticks: number }
  /** Indoors at home until the next workday. */
  | { t: 'home' }

export interface ResidentEntity {
  id: EntityId
  kind: 'resident'
  name: string
  character: string
  quirk: Quirk
  homeId: EntityId
  x: number
  z: number
  facing: number
  /** Where this resident works, or null when jobless. */
  workplaceId: EntityId | null
  /** Placed by the player: never moved by morning rebalancing. */
  pinned: boolean
  /** Tick hired at the current workplace. */
  hiredAt: number
  /** Tick this resident last became jobless (orders who fills the next vacancy). */
  joblessSince: number
  /** The delivery this resident has claimed, if any. */
  deliveryId: string | null
  /** Indoors at home (night). */
  atHome: boolean
  carrying: Slot | null
  task: WorkerTask
  /** Work actions done today (for the output budget). */
  actionsToday: number
  /** Nap already taken today. */
  nappedToday: boolean
  moving: boolean
  acting: number
  /** Removed from this workplace by the player: not re-hired there until the next morning. */
  quitFrom?: EntityId
}

/** What a visitor is doing now (visitors-and-chains, Decision 4). */
export type VisitorTask =
  | { t: 'walk'; path: number[]; step: number; goals: number[]; nav: number }
  /** Buying at a stall; `waited` counts ticks spent waiting for its keeper to come back. */
  | { t: 'act'; ticks: number; stallId: EntityId | null; waited?: number }
  | { t: 'wait'; ticks: number }

export type VisitorStep = 'toSquare' | 'shop' | 'rest' | 'leave'
export type VisitorMood = 'happy' | 'ok' | 'sad' | 'sightseer'

export interface VisitorEntity {
  id: EntityId
  kind: 'visitor'
  x: number
  z: number
  facing: number
  /** Which visitor character model. */
  look: number
  /** 'road', or the gateway building's id. */
  gateway: string
  wants: ItemKind[]
  bought: ItemKind[]
  missed: ItemKind[]
  /** Tick they arrived. */
  arrived: number
  step: VisitorStep
  /** Null between steps: the next plan picks a task. */
  task: VisitorTask | null
  moving: boolean
  acting: number
}

export type Entity = TreeEntity | RockEntity | PileEntity | BuildingEntity | BlueprintEntity | ResidentEntity | VisitorEntity

/** Visitor bookkeeping (visitors spec). */
export interface VisitorsState {
  /** Next arrival tick per gateway key ('road', or a gateway building's id). */
  next: Record<string, number>
  /** In-game day the counters below are for. */
  day: number
  today: number
  servedToday: number
}

export interface Request {
  id: number
  item: 'bench' | 'birdhouse' | 'fence'
  qty: number
  reward: number
}

/** A workplace asking for one more worker (workplaces spec). Filled vacancies are staff. */
export interface Vacancy {
  id: string
  workplaceId: EntityId
  /** Tick posted: the queue is oldest first. */
  posted: number
}

/** One trip's worth of goods to move (deliveries spec). */
export interface Delivery {
  /** Nobody could reach it: couriers skip it until this tick, so it can't block the queue. */
  stuckUntil?: number
  id: string
  item: ItemKind
  /** At most one carry. */
  qty: number
  /** Supply jobs: null, the source is chosen at claim. Store jobs: the workplace whose output is stored. */
  from: EntityId | null
  /** Supply jobs: the building that needs it. Store jobs: null, a storage is chosen at claim. */
  to: EntityId | null
  posted: number
  claim: { by: EntityId; from: EntityId; to: EntityId; picked: boolean } | null
}

export interface NotebookState {
  /** Goal id -> completed (true) */
  completed: Record<string, boolean>
  claimed: Record<string, boolean>
  /** Counters used by goal conditions. */
  stats: Record<string, number>
}

/** The town bars, tiers and level (town-progression spec; design.md, Decisions 1, 3 and 10). */
export interface ProgressState {
  /** Each bar's highest value ever reached: tiers come from this, so it never drops. */
  best: Record<Bar, number>
  /** Bar points from claimed Notebook goals. */
  bonus: Record<Bar, number>
  /** Highest tier of each bar whose gift and card have been given. */
  rewarded: Record<Bar, number>
  level: number
  stars: number
}

export interface GameState {
  formatVersion: 5
  tick: number
  /** The town's host player: the only one who may change town settings or admit players. */
  host: PlayerId
  /** Counter for guest player ids (g1, g2, ...). */
  nextGuest: number
  settings: WorldSettings
  rng: RngState
  map: {
    w: number
    h: number
    terrain: number[]
    floor: number[]
    /** Entity occupying each tile (buildings, blueprints, trees, rocks), '' if free. */
    occupant: string[]
    spawnX: number
    spawnZ: number
  }
  land: {
    areaSize: number
    cols: number
    rows: number
    owned: boolean[]
    purchases: number
  }
  nextId: number
  players: Record<PlayerId, Player>
  entities: Record<EntityId, Entity>
  coins: number
  progress: ProgressState
  /** Open vacancies, oldest first. */
  vacancies: Vacancy[]
  /** The town delivery queue, oldest first. */
  deliveries: Delivery[]
  nextJobId: number
  /** The Town Square and where the road meets the map edge (tile index; null when there is no road). */
  town: { squareId: EntityId | null; roadEntry: number | null; /** The starter town was asked for but didn't fit: noticed on the first tick. */ starterMissing?: true }
  /** Buildings the player has unlocked in the build menu. */
  unlockedBuildings: BuildingType[]
  notebook: NotebookState
  nextRequestId: number
  /** Index of names used for townsfolk. */
  residentsArrived: number
  /** Navigation grid version, bumped when walkability changes (pathfinding cache key). */
  navVersion: number
  visitors: VisitorsState
}

// ---------------------------------------------------------------------------------------------
// Commands: every state change is one of these (game-simulation spec).

export type Command =
  | { type: 'setMoveInput'; playerId: PlayerId; x: number; y: number }
  | { type: 'interact'; playerId: PlayerId; targetId?: EntityId }
  | { type: 'selectSlot'; playerId: PlayerId; slot: number }
  | { type: 'dropStack'; playerId: PlayerId; slot: number }
  | { type: 'placeBlueprint'; playerId: PlayerId; building: BuildingType; x: number; z: number; rot: Rotation }
  | { type: 'cancelBlueprint'; playerId: PlayerId; id: EntityId }
  | { type: 'moveBuilding'; playerId: PlayerId; id: EntityId; x: number; z: number; rot: Rotation }
  | { type: 'pickUpBuilding'; playerId: PlayerId; id: EntityId }
  | { type: 'paintFloor'; playerId: PlayerId; floor: 'path' | 'flowerbed' | 'road' | 'none'; tiles: number[] }
  | { type: 'buyArea'; playerId: PlayerId; area: number }
  | { type: 'storageTransfer'; playerId: PlayerId; id: EntityId; item: ItemKind; qty: number; dir: 'in' | 'out' }
  | { type: 'craft'; playerId: PlayerId; benchId: EntityId; item: 'bench' | 'birdhouse' | 'fence' }
  | { type: 'fulfilRequest'; playerId: PlayerId; boardId: EntityId; requestId: number }
  | { type: 'assignWorker'; playerId: PlayerId; residentId: EntityId; workplaceId: EntityId }
  | { type: 'removeWorker'; playerId: PlayerId; residentId: EntityId }
  | { type: 'setPinned'; playerId: PlayerId; residentId: EntityId; pinned: boolean }
  | { type: 'setStaffLimit'; playerId: PlayerId; workplaceId: EntityId; limit: number }
  | { type: 'setStallItems'; playerId: PlayerId; stallId: EntityId; items: ItemKind[] }
  | { type: 'setRecipe'; playerId: PlayerId; buildingId: EntityId; recipe: RecipeId }
  | { type: 'cancelDelivery'; playerId: PlayerId; deliveryId: string }
  | { type: 'setTownSetting'; playerId: PlayerId; key: string; value: number | boolean }
  | { type: 'claimGoal'; playerId: PlayerId; goalId: string }
  | { type: 'setNotebookHidden'; playerId: PlayerId; hidden: boolean }
  | { type: 'placeDecoration'; playerId: PlayerId; decor: DecorId; x: number; z: number; rot: Rotation }
  | { type: 'plantSaplings'; playerId: PlayerId; tiles: number[] }
  | { type: 'travelToSquare'; playerId: PlayerId }
  /** Host only: admit a guest by device key (a new player, or the away player with that key); key null renames the host. */
  | { type: 'playerJoin'; playerId: PlayerId; name: string; character: string; key: string | null }
  /** Host only: mark a guest away. */
  | { type: 'playerLeave'; playerId: PlayerId; guestId: PlayerId }

export type CommandType = Command['type']

// ---------------------------------------------------------------------------------------------
// Events: transient outputs for audio, effects and notices. Not part of saved state.

export type SimEvent =
  | { type: 'rejected'; playerId: PlayerId; command: CommandType; reason: string }
  | { type: 'notice'; playerId: PlayerId | null; text: string }
  | { type: 'chop'; x: number; z: number }
  | { type: 'treeFelled'; x: number; z: number }
  | { type: 'mine'; x: number; z: number }
  | { type: 'pickup'; playerId: PlayerId; item: ItemKind; qty: number }
  | { type: 'drop'; x: number; z: number }
  | { type: 'place'; x: number; z: number }
  | { type: 'deliver'; x: number; z: number }
  | { type: 'sawmillLoaded'; logs: number; x: number; z: number }
  | { type: 'buildComplete'; id: EntityId; x: number; z: number }
  | { type: 'coins'; amount: number; x: number; z: number }
  | { type: 'crafted'; item: ItemKind; playerId: PlayerId }
  | { type: 'residentArrived'; id: EntityId; name: string }
  | { type: 'hired'; residentId: EntityId; workplaceId: EntityId }
  | { type: 'requestFulfilled'; reward: number }
  | { type: 'areaBought'; area: number }
  | { type: 'goalCompleted'; goalId: string }
  | { type: 'tierReached'; bar: Bar; tier: number; reward: TierReward; gift: number }
  | { type: 'levelUp'; level: number; gift: number }
  | { type: 'star'; n: number; gift: number }
  | { type: 'openPanel'; playerId: PlayerId; targetId: EntityId }
  | { type: 'visitorArrived'; id: EntityId; gateway: string; train: boolean }
  | { type: 'visitorBought'; id: EntityId; item: ItemKind; coins: number; x: number; z: number }
  | { type: 'visitorLeft'; id: EntityId; mood: VisitorMood; missed: ItemKind[] }
  | { type: 'made'; buildingId: EntityId; item: ItemKind; qty: number }
  | { type: 'playerJoined'; playerId: PlayerId; name: string; rejoin: boolean }
  | { type: 'playerLeft'; playerId: PlayerId; name: string }
