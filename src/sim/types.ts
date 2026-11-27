// Game state and command types. State is plain JSON-serialisable data (design.md, Decision 2).
import type { RngState } from './rng'
import type { ItemKind, JobKind } from './tuning'

export type { ItemKind, JobKind }
export type EntityId = string
export type PlayerId = string

export type MapSize = 'small' | 'medium' | 'large'

export const Terrain = { Grass: 0, Sand: 1, Water: 2, Meadow: 3 } as const
export const Floor = { None: 0, Path: 1, Flowerbed: 2 } as const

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
}

export interface Player {
  id: PlayerId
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
  /** Cottage: resident living here. Market stall: assigned keeper. */
  residentId: EntityId | null
  keeperId: EntityId | null
  /** Request board: its open requests. */
  requests: Request[]
  requestRefill: number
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

export interface Job {
  kind: JobKind
  /** chopper/planter: painted tile indices. */
  area: number[]
  /** courier: source and destination entity ids. */
  from: EntityId | null
  to: EntityId | null
  /** stallKeeper: the stall. */
  stallId: EntityId | null
}

export type WorkerAction = 'chop' | 'plant' | 'pickup' | 'deliver'

export type WorkerTask =
  /** Waiting. A non-empty reason shows the idle indicator; retry happens after `wait` ticks. */
  | { t: 'idle'; reason: string; wait: number }
  /** Walking a path toward any of `goals`; recomputed if the nav grid version changes. */
  | { t: 'walk'; path: number[]; step: number; goals: number[]; nav: number; then: WorkerTask }
  | { t: 'act'; targetId: EntityId | null; tile: number; ticks: number; action: WorkerAction }
  | { t: 'nap'; ticks: number }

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
  job: Job | null
  /** Job this resident is offering to take over ("I can do that!"). */
  offer: JobKind | null
  demos: Partial<Record<JobKind, number>>
  carrying: Slot | null
  task: WorkerTask
  /** Work actions done today (for the output budget). */
  actionsToday: number
  /** Nap already taken today. */
  nappedToday: boolean
  moving: boolean
  acting: number
}

export type Entity = TreeEntity | RockEntity | PileEntity | BuildingEntity | BlueprintEntity | ResidentEntity

export interface Request {
  id: number
  item: 'bench' | 'birdhouse' | 'fence'
  qty: number
  reward: number
}

export interface NotebookState {
  /** Goal id -> completed (true) */
  completed: Record<string, boolean>
  claimed: Record<string, boolean>
  /** Counters used by goal conditions. */
  stats: Record<string, number>
}

export interface GameState {
  formatVersion: 1
  tick: number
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
  charm: number
  unlockedJobs: JobKind[]
  /** Buildings the player has unlocked in the build menu. */
  unlockedBuildings: BuildingType[]
  notebook: NotebookState
  nextRequestId: number
  /** Index of names used for townsfolk. */
  residentsArrived: number
  /** Navigation grid version, bumped when walkability changes (pathfinding cache key). */
  navVersion: number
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
  | { type: 'paintFloor'; playerId: PlayerId; floor: 'path' | 'flowerbed' | 'none'; tiles: number[] }
  | { type: 'buyArea'; playerId: PlayerId; area: number }
  | { type: 'storageTransfer'; playerId: PlayerId; id: EntityId; item: ItemKind; qty: number; dir: 'in' | 'out' }
  | { type: 'craft'; playerId: PlayerId; benchId: EntityId; item: 'bench' | 'birdhouse' | 'fence' }
  | { type: 'fulfilRequest'; playerId: PlayerId; boardId: EntityId; requestId: number }
  | { type: 'acceptOffer'; playerId: PlayerId; residentId: EntityId }
  | { type: 'declineOffer'; playerId: PlayerId; residentId: EntityId }
  | { type: 'assignJob'; playerId: PlayerId; residentId: EntityId; job: JobKind }
  | { type: 'unassignJob'; playerId: PlayerId; residentId: EntityId }
  | { type: 'setWorkArea'; playerId: PlayerId; residentId: EntityId; tiles: number[] }
  | { type: 'setCourierRoute'; playerId: PlayerId; residentId: EntityId; from: EntityId; to: EntityId }
  | { type: 'setStall'; playerId: PlayerId; residentId: EntityId; stallId: EntityId }
  | { type: 'claimGoal'; playerId: PlayerId; goalId: string }
  | { type: 'setNotebookHidden'; playerId: PlayerId; hidden: boolean }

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
  | { type: 'offer'; residentId: EntityId; job: JobKind }
  | { type: 'jobAssigned'; residentId: EntityId; job: JobKind }
  | { type: 'requestFulfilled'; reward: number }
  | { type: 'areaBought'; area: number }
  | { type: 'goalCompleted'; goalId: string }
  | { type: 'openPanel'; playerId: PlayerId; targetId: EntityId }
