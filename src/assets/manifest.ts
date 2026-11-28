// Asset manifest: maps visual ids to Kenney GLBs with the per-pack rules that put every model
// on the shared 1-unit tile grid. Scales are data: tune them in the lineup scene
// (?scene=lineup), not in rendering code.
//
// Any imported model can be used by its catalog id ("food/bread"). Add a curated entry to
// MODELS for a game object, or to MODEL_OVERRIDES when a model needs its own size everywhere.

import type { CatalogId, PackFile, PackId } from './catalog.generated'

export type { CatalogId, PackId }

export interface PackRule {
  /** Uniform scale that converts the pack's native grid to 1 world unit per tile. */
  scale: number
  /** Materials are recoloured from the shared palette (see palette.ts). */
  recolor?: boolean
  /** Models are shifted so their horizontal centre sits on the placement point. */
  center?: boolean
}

export const PACK_RULES: Record<PackId, PackRule> = {
  suburban: { scale: 2.25 }, // native grid step 0.4
  commercial: { scale: 2.25 },
  industrial: { scale: 2.25 }, // same grid as the other City Kits
  survival: { scale: 2 }, // native grid step 0.5
  nature: { scale: 2.4, recolor: true }, // native 1.0 tiles, but its props read small next to the 2.0 kits
  characters: { scale: 1.6 }, // tuned so a character is ~2/3 of a one-storey suburban house
  train: { scale: 1 }, // track pieces are already one tile wide
  car: { scale: 0.75 },
  food: { scale: 0.4 },
  furniture: { scale: 1.4, recolor: true, center: true }, // most models pivot on a corner
  coaster: { scale: 1 }, // track pieces are already on the 1-unit grid
  watercraft: { scale: 0.6 },
}

export type Vec3 = readonly [number, number, number]

export interface ModelDef {
  pack: PackId
  file: string
  /** Multiplier on the pack scale (default 1). A Vec3 scales non-uniformly. */
  scale?: number | Vec3
  /** Extra yaw in radians so the model's front faces +Z (the default facing). */
  yaw?: number
  /** Footprint in tiles (x, z) when placed on its own. */
  footprint: readonly [number, number]
  /** From the pack rules or MODEL_OVERRIDES. Applied to the loaded file, so it holds per file. */
  recolor?: boolean
  /** From the pack rules or MODEL_OVERRIDES. Applied to the loaded file, so it holds per file. */
  center?: boolean
}

export interface Piece {
  model: ModelRef
  /** Position in tiles relative to the footprint centre (y is up). */
  pos?: Vec3
  yaw?: number
  scale?: number | Vec3
}

export interface CompositeDef {
  footprint: readonly [number, number]
  pieces: readonly Piece[]
  /** Optional point light (e.g. lamps), position relative to the footprint centre. */
  light?: { pos: Vec3; color: string; intensity: number; distance: number }
}

/** Stalls cover 2x2 tiles: their bodies are 1x1 in the kit, and the awnings overhang the front. */
const STALL: Partial<ModelDef> = { scale: 2, footprint: [2, 2] }

/** Models that need their own size however they are named, including by catalog id. */
const MODEL_OVERRIDES: Partial<Record<CatalogId, Partial<ModelDef>>> = {
  'coaster/stall-drinks': STALL,
  'coaster/stall-food': STALL,
  'coaster/stall-information': STALL,
  'coaster/stall-toilets': STALL,
  // Decoration pieces (new-game-progression task 7.1), tuned in the lineup scene beside a cottage:
  // furniture reads small at the pack scale, nature statues and props large.
  'furniture/benchCushion': { scale: 1.3 },
  'furniture/chairRounded': { scale: 1.3 },
  'furniture/tableRound': { scale: 1.3 },
  'furniture/lampRoundFloor': { scale: 1.3 },
  'furniture/lampSquareFloor': { scale: 1.3 },
  'furniture/tableCloth': { scale: 1.2 },
  'furniture/tableCross': { scale: 1.2 },
  'furniture/chairModernCushion': { scale: 1.3 },
  'furniture/tableCoffee': { scale: 1.3 },
  'furniture/plantSmall1': { scale: 2.6 },
  'furniture/radio': { scale: 1.6 },
  'nature/flower_purpleC': { scale: 1.6 },
  'nature/flower_redC': { scale: 1.6 },
  'nature/flower_yellowC': { scale: 1.6 },
  'nature/mushroom_tanTall': { scale: 1.6 },
  'nature/log_stack': { scale: 0.5 },
  'nature/log_stackLarge': { scale: 0.6 },
  'nature/tent_smallOpen': { scale: 0.6 },
  'nature/tent_smallClosed': { scale: 0.6 },
  'nature/statue_head': { scale: 0.45 },
  'nature/statue_column': { scale: 0.45 },
  'nature/statue_block': { scale: 0.45 },
  'nature/statue_ring': { scale: 0.5 },
  'nature/statue_columnDamaged': { scale: 0.5 },
  'nature/sign': { scale: 0.8 },
  'industrial/detail-tank': { scale: 0.6 },
  'survival/rock-flat-grass': { scale: 0.4 },
  'nature/log': { scale: 0.5 },
  'nature/campfire_logs': { scale: 1.6 },
  'nature/campfire_planks': { scale: 1.6 },
}

/** What one curated entry may change for itself. Everything else holds for every use of the file. */
type EntryOptions = Pick<ModelDef, 'scale' | 'yaw'>

const define = (pack: PackId, file: string, footprint?: readonly [number, number], extra: EntryOptions = {}): ModelDef => {
  const { recolor, center } = PACK_RULES[pack]
  const own = MODEL_OVERRIDES[`${pack}/${file}` as CatalogId]
  return {
    pack,
    file,
    ...(recolor ? { recolor } : {}),
    ...(center ? { center } : {}),
    ...own,
    ...extra,
    footprint: footprint ?? own?.footprint ?? [1, 1],
  }
}

/** A curated entry. The file name is checked against the pack's catalog. */
const m = <P extends PackId>(pack: P, file: NoInfer<PackFile<P>>, footprint?: readonly [number, number], extra?: EntryOptions): ModelDef =>
  define(pack, file, footprint, extra)

export const MODELS = {
  // Nature & resources (Survival Kit is the primary source, design.md Decision 4)
  tree: m('survival', 'tree'),
  treeTall: m('survival', 'tree-tall'),
  treeAutumn: m('survival', 'tree-autumn'),
  stump: m('survival', 'tree-trunk', [1, 1], { scale: 1.4 }),
  log: m('survival', 'tree-log'),
  logSmall: m('survival', 'tree-log-small'),
  rockA: m('survival', 'rock-a', [1, 1], { scale: 0.85 }),
  rockB: m('survival', 'rock-b', [1, 1], { scale: 0.7 }),
  rockC: m('survival', 'rock-c', [1, 1], { scale: 0.75 }),
  grassTuft: m('survival', 'grass'),
  grassTuftLarge: m('survival', 'grass-large'),
  flowerRed: m('nature', 'flower_redA'),
  flowerYellow: m('nature', 'flower_yellowA'),
  flowerPurple: m('nature', 'flower_purpleA'),
  flowerRedB: m('nature', 'flower_redB'),
  flowerYellowB: m('nature', 'flower_yellowB'),
  flowerPurpleB: m('nature', 'flower_purpleB'),
  bush: m('nature', 'plant_bush'),
  bushSmall: m('nature', 'plant_bushSmall'),
  bushLarge: m('nature', 'plant_bushLarge'),
  mushroom: m('nature', 'mushroom_red'),
  lilyLarge: m('nature', 'lily_large'),
  lilySmall: m('nature', 'lily_small'),
  potSmall: m('nature', 'pot_small'),

  // Item visuals (dropped piles and carried items)
  itemWood: m('survival', 'resource-wood', [1, 1], { scale: 1.5 }),
  itemPlanks: m('survival', 'resource-planks', [1, 1], { scale: 0.9 }),
  itemStone: m('survival', 'resource-stone', [1, 1], { scale: 1.4 }),
  itemBucket: m('survival', 'bucket', [1, 1], { scale: 1.3 }),
  axe: m('survival', 'tool-axe'),
  hammer: m('survival', 'tool-hammer'),
  shovel: m('survival', 'tool-shovel'),

  // Construction pieces
  box: m('survival', 'box'),
  boxLarge: m('survival', 'box-large'),
  boxOpen: m('survival', 'box-open'),
  chest: m('survival', 'chest'),
  barrel: m('survival', 'barrel'),
  workbench: m('survival', 'workbench'),
  workbenchGrind: m('survival', 'workbench-grind'),
  workbenchAnvil: m('survival', 'workbench-anvil'),
  structure: m('survival', 'structure'),
  structureRoof: m('survival', 'structure-roof'),
  structureFloor: m('survival', 'structure-floor'),
  structureCanvas: m('survival', 'structure-canvas'),
  floor: m('survival', 'floor'),
  signpost: m('survival', 'signpost'),
  signpostSingle: m('survival', 'signpost-single'),
  campfirePit: m('survival', 'campfire-pit'),
  awning: m('commercial', 'detail-awning'),
  awningWide: m('commercial', 'detail-awning-wide'),
  parasolA: m('commercial', 'detail-parasol-a'),
  parasolB: m('commercial', 'detail-parasol-b'),
  overhangWide: m('commercial', 'detail-overhang-wide'),

  // Houses (one-storey suburban houses used for cottages)
  houseA: m('suburban', 'building-type-a', [3, 3]),
  houseG: m('suburban', 'building-type-g', [3, 3]),
  houseH: m('suburban', 'building-type-h', [3, 3]),
  houseI: m('suburban', 'building-type-i', [3, 3]),
  houseM: m('suburban', 'building-type-m', [3, 3]),
  houseTwoStorey: m('suburban', 'building-type-b', [4, 3]),
  fence: m('suburban', 'fence'),
  fenceLow: m('suburban', 'fence-low'),
  planter: m('suburban', 'planter'),
  pathTile: m('suburban', 'path-short', [1, 1], { scale: 2.2 }),
  pathStones: m('suburban', 'path-stones-short', [1, 1], { scale: 2.2 }),

  // Characters (Mini Characters: every file carries the full animation set)
  characterFemaleA: m('characters', 'character-female-a'),
  characterFemaleB: m('characters', 'character-female-b'),
  characterFemaleC: m('characters', 'character-female-c'),
  characterFemaleD: m('characters', 'character-female-d'),
  characterFemaleE: m('characters', 'character-female-e'),
  characterFemaleF: m('characters', 'character-female-f'),
  characterMaleA: m('characters', 'character-male-a'),
  characterMaleB: m('characters', 'character-male-b'),
  characterMaleC: m('characters', 'character-male-c'),
  characterMaleD: m('characters', 'character-male-d'),
  characterMaleE: m('characters', 'character-male-e'),
  characterMaleF: m('characters', 'character-male-f'),
  characterMaleG: m('characters', 'character-male-g'),
  characterWorker: m('characters', 'character-worker'),
  characterKnight: m('characters', 'character-knight'),
  characterRobot: m('characters', 'character-robot'),
  characterAlien: m('characters', 'character-alien'),
} as const satisfies Record<string, ModelDef>

export type ModelId = keyof typeof MODELS

/** Characters the player can pick on the setup screen, and that townsfolk are drawn from. */
export const PLAYER_CHARACTERS = [
  'characterFemaleA', 'characterMaleA', 'characterFemaleB', 'characterMaleB',
  'characterFemaleC', 'characterMaleC', 'characterMaleD', 'characterWorker', 'characterRobot',
] as const satisfies readonly ModelId[]

export const TOWNSFOLK_CHARACTERS = [
  'characterFemaleD', 'characterFemaleE', 'characterFemaleF', 'characterMaleD',
  'characterMaleE', 'characterMaleF', 'characterMaleG', 'characterKnight', 'characterAlien',
] as const satisfies readonly ModelId[]

/** Visitor looks (indexed by `visitor.look`): the player pool, so none of them is a townsfolk model. */
export const VISITOR_CHARACTERS = [
  'characterFemaleA', 'characterMaleA', 'characterFemaleB', 'characterMaleB',
  'characterFemaleC', 'characterMaleC', 'characterWorker', 'characterRobot',
] as const satisfies readonly ModelId[]

export const COTTAGE_MODELS = ['houseH', 'houseI', 'houseG', 'houseA', 'houseM'] as const satisfies readonly ModelId[]

/** Production buildings assembled from kit pieces (design.md, Decision 5). */
export const COMPOSITES = {
  sawmill: {
    footprint: [2, 2],
    pieces: [
      { model: 'structure', pos: [0, 0, 0], scale: [1.8, 1.5, 1.8] },
      { model: 'structureRoof', pos: [0, 1.5, 0], scale: [1.2, 0.8, 1.2] },
      { model: 'workbenchGrind', pos: [0, 0, 0], scale: 1.7 },
      { model: 'log', pos: [-0.7, 0.12, 0.7], yaw: Math.PI / 2, scale: 0.55 },
      { model: 'itemPlanks', pos: [0.6, 0, 0.7], yaw: Math.PI / 2 },
      { model: 'itemBucket', pos: [0.75, 0, -0.7] },
    ],
  },
  carpentryBench: {
    footprint: [2, 1],
    pieces: [
      { model: 'workbench', pos: [-0.4, 0, 0], scale: 1.7 },
      { model: 'workbench', pos: [0.4, 0, 0], scale: 1.7 },
      { model: 'hammer', pos: [-0.35, 0.95, 0.05], yaw: 0.6, scale: [1.5, 1.5, 1.5] },
      { model: 'itemPlanks', pos: [0.4, 1.0, 0], yaw: Math.PI / 2, scale: 0.6 },
    ],
  },
  marketStall: {
    footprint: [2, 2],
    pieces: [
      { model: 'workbench', pos: [-0.4, 0, 0.2], scale: 1.8 },
      { model: 'workbench', pos: [0.4, 0, 0.2], scale: 1.8 },
      { model: 'structure', pos: [0, 0, -0.1], scale: [2, 1.6, 1.3] },
      { model: 'awningWide', pos: [0, 1.2, 0.1], scale: [1.1, 1, 1.6] },
      { model: 'parasolA', pos: [0.85, 0, -0.75], scale: 1 },
      { model: 'barrel', pos: [-0.8, 0, -0.7], scale: 0.9 },
      { model: 'itemPlanks', pos: [0.4, 1.0, 0.2], yaw: Math.PI / 2, scale: 0.6 },
    ],
  },
  storageShed: {
    footprint: [2, 2],
    pieces: [
      { model: 'structure', pos: [0, 0, 0], scale: 1.9 },
      { model: 'structureCanvas', pos: [0, 0, 0], scale: 1.9 },
      { model: 'boxLarge', pos: [-0.35, 0, 0.35], scale: 1.2 },
      { model: 'box', pos: [0.4, 0, 0.4], scale: 1.2 },
    ],
  },
  crate: {
    footprint: [1, 1],
    pieces: [{ model: 'chest', pos: [0, 0, 0], scale: 1.6 }],
  },
  requestBoard: {
    footprint: [1, 1],
    pieces: [{ model: 'signpost', pos: [0, 0, 0], scale: 2.1 }],
  },
  bench: {
    footprint: [1, 1],
    pieces: [
      { model: 'logSmall', pos: [0, 0.12, 0], yaw: Math.PI / 2, scale: 0.8 },
    ],
  },
  birdhouse: {
    footprint: [1, 1],
    pieces: [
      { model: 'stump', pos: [0, 0, 0], scale: [0.45, 3.4, 0.45] },
      { model: 'box', pos: [0, 1.25, 0], scale: 1.1 },
      { model: 'structureRoof', pos: [0, 1.5, 0], scale: 0.62 },
    ],
  },
  fenceSection: {
    footprint: [1, 1],
    pieces: [{ model: 'fence', pos: [0, 0, 0], scale: 0.93 }],
  },
  lamp: {
    footprint: [1, 1],
    pieces: [
      { model: 'stump', pos: [0, 0, 0], scale: [0.3, 5, 0.3] },
      { model: 'potSmall', pos: [0, 1.85, 0], scale: 0.75 },
    ],
    light: { pos: [0, 2.0, 0], color: '#ffd28a', intensity: 6, distance: 6 },
  },
  // Workplaces from change 1 (art-and-audio spec: small structures assembled from kit pieces).
  foresterHut: {
    footprint: [2, 2],
    pieces: [
      { model: 'structure', pos: [0.15, 0, -0.15], scale: [1.4, 1.35, 1.4] },
      { model: 'structureRoof', pos: [0.15, 1.35, -0.15], scale: [0.95, 0.75, 0.95] },
      { model: 'workbench', pos: [0.2, 0, -0.2], scale: 1.4 },
      { model: 'log', pos: [-0.65, 0.12, 0.55], yaw: Math.PI / 2, scale: 0.5 },
      { model: 'log', pos: [-0.65, 0.34, 0.55], yaw: Math.PI / 2, scale: 0.45 },
      { model: 'itemWood', pos: [0.55, 0, 0.65], scale: 1.1 },
      { model: 'axe', pos: [0.25, 0.95, -0.2], yaw: 0.9, scale: 1.4 },
    ],
  },
  courierPost: {
    footprint: [2, 2],
    pieces: [
      { model: 'structure', pos: [0, 0, -0.2], scale: [1.8, 1.3, 1.2] },
      { model: 'structureCanvas', pos: [0, 0, -0.2], scale: [1.8, 1.3, 1.2] },
      { model: 'boxLarge', pos: [-0.45, 0, -0.35], scale: 1.1 },
      { model: 'box', pos: [0.35, 0, -0.4], scale: 1.1 },
      { model: 'box', pos: [0.4, 0.42, -0.4], scale: 0.9, yaw: 0.4 },
      { model: 'barrel', pos: [0.75, 0, 0.6], scale: 0.85 },
      { model: 'signpostSingle', pos: [-0.75, 0, 0.7], scale: 1.6 },
    ],
  },
  // The paving is drawn as one flat slab by the renderer (Buildings.tsx); these are what stands on it.
  townSquare: {
    footprint: [3, 3],
    pieces: [
      { model: 'nature/statue_obelisk', pos: [0, 0, 0], scale: 0.55 },
      { model: 'coaster/bench', pos: [0, 0, -1.15], scale: 0.9 },
      { model: 'coaster/bench', pos: [0, 0, 1.15], yaw: Math.PI, scale: 0.9 },
      { model: 'planter', pos: [-1.1, 0, -1.1], scale: 0.8 },
      { model: 'planter', pos: [1.1, 0, 1.1], scale: 0.8 },
      { model: 'flowerYellow', pos: [-1.1, 0.24, -1.1], scale: 0.6 },
      { model: 'flowerRed', pos: [1.1, 0.24, 1.1], scale: 0.6 },
    ],
  },
  // Change 2 buildings (visitors-and-chains task 6.1). The wheat field and orchard are drawn by Crops.tsx.
  bakery: {
    footprint: [2, 2],
    pieces: [
      // A low two-storey shopfront (building-a is a three-storey block, too tall beside the cottages).
      { model: 'commercial/building-c', pos: [0, 0, -0.1], scale: 0.85 },
      { model: 'commercial/detail-awning', pos: [0, 0.55, 0.42], scale: 0.85 },
      { model: 'box', pos: [0.6, 0, 0.85], scale: 0.6 },
      { model: 'food/loaf', pos: [0.6, 0.5, 0.85], scale: 2.2, yaw: 0.4 },
      { model: 'food/loaf-round', pos: [-0.5, 0, 0.9], scale: 2.4 },
    ],
  },
  craftWorkshop: {
    footprint: [3, 2],
    pieces: [
      { model: 'commercial/building-e', pos: [0, 0, -0.15], scale: 0.75 },
      { model: 'workbench', pos: [-1.0, 0, 0.8], scale: 1.1 },
      { model: 'nature/pot_large', pos: [0.35, 0, 0.85], scale: 0.8 },
      { model: 'flowerRed', pos: [0.35, 0.3, 0.85], scale: 0.8 },
      { model: 'furniture/lampRoundTable', pos: [1.1, 0, 0.8], scale: 1.6 },
    ],
  },
  familyHouse: {
    footprint: [4, 4],
    pieces: [
      { model: 'suburban/building-type-d', pos: [0, 0, -0.7], scale: 1 },
      { model: 'planter', pos: [-1.2, 0, 0.8], scale: 0.9 },
      { model: 'flowerYellow', pos: [-1.2, 0.27, 0.8], scale: 0.7 },
      { model: 'planter', pos: [1.2, 0, 0.8], scale: 0.9 },
      { model: 'flowerRed', pos: [1.2, 0.27, 0.8], scale: 0.7 },
      { model: 'suburban/tree-small', pos: [1.5, 0, 1.4], scale: 1 },
      { model: 'fenceLow', pos: [-0.4, 0, 1.7], scale: 1 },
      { model: 'fenceLow', pos: [0.4, 0, 1.7], scale: 1 },
    ],
  },
  warehouse: {
    footprint: [4, 3],
    pieces: [
      { model: 'industrial/building-a', pos: [0, 0, -0.3], scale: 0.85 },
      { model: 'boxLarge', pos: [-1.3, 0, 1.1], scale: 1.2 },
      { model: 'box', pos: [-0.6, 0, 1.15], scale: 1.2 },
      { model: 'box', pos: [-0.6, 0.5, 1.15], scale: 1, yaw: 0.4 },
      { model: 'barrel', pos: [1.4, 0, 1.1], scale: 0.9 },
    ],
  },
  shuttleStop: {
    footprint: [2, 1],
    pieces: [
      { model: 'stump', pos: [-0.8, 0, -0.2], scale: [0.3, 3.8, 0.3] },
      { model: 'stump', pos: [0.8, 0, -0.2], scale: [0.3, 3.8, 0.3] },
      { model: 'awningWide', pos: [0, 1.15, -0.2], scale: [1.1, 0.8, 2] },
      { model: 'coaster/bench', pos: [0, 0, -0.2], scale: 1.3 },
      { model: 'signpostSingle', pos: [0.95, 0, 0.35], scale: 2 },
    ],
  },
  trainStation: {
    footprint: [5, 3],
    pieces: [
      { model: 'coaster/station', pos: [-0.7, 0, -0.55], scale: 2.3 },
      { model: 'coaster/station-fence', pos: [-0.7, 0, -0.55], scale: 2.3 },
      { model: 'commercial/building-d', pos: [1.7, 0, -0.6], scale: 0.9 },
      { model: 'train/track', pos: [-2, 0, 1.0], yaw: Math.PI / 2 },
      { model: 'train/track', pos: [-1, 0, 1.0], yaw: Math.PI / 2 },
      { model: 'train/track', pos: [0, 0, 1.0], yaw: Math.PI / 2 },
      { model: 'train/track', pos: [1, 0, 1.0], yaw: Math.PI / 2 },
      { model: 'train/track', pos: [2, 0, 1.0], yaw: Math.PI / 2 },
      { model: 'coaster/bench', pos: [-1.5, 0, 0.35], yaw: Math.PI, scale: 0.9 },
    ],
  },
  // A carried flower pot (items only).
  flowerPotItem: {
    footprint: [1, 1],
    pieces: [
      { model: 'nature/pot_large', pos: [0, 0, 0], scale: 1 },
      { model: 'flowerRed', pos: [0, 0.35, 0], scale: 1 },
    ],
  },
  flowerbed: {
    footprint: [1, 1],
    pieces: [
      { model: 'planter', pos: [0, 0, 0], scale: 1.05 },
      { model: 'flowerRed', pos: [-0.25, 0.3, 0], scale: 0.7 },
      { model: 'flowerYellow', pos: [0.02, 0.3, 0.05], scale: 0.7 },
      { model: 'flowerPurple', pos: [0.27, 0.3, -0.05], scale: 0.7 },
    ],
  },
} as const satisfies Record<string, CompositeDef>

export type CompositeId = keyof typeof COMPOSITES

/** A curated game model, or any imported model by "<pack>/<file>". */
export type ModelRef = ModelId | CatalogId

const catalogDefs = new Map<CatalogId, ModelDef>()

const isCurated = (ref: ModelRef): ref is ModelId => Object.hasOwn(MODELS, ref)

/**
 * The definition for a model. Catalog models get their pack's rules and a 1x1 footprint unless
 * they have an override. The same object is returned every time, because renderers memoise on it.
 */
export function modelDef(ref: ModelRef): ModelDef {
  if (isCurated(ref)) return MODELS[ref]
  let def = catalogDefs.get(ref)
  if (!def) {
    const slash = ref.indexOf('/')
    def = define(ref.slice(0, slash) as PackId, ref.slice(slash + 1))
    catalogDefs.set(ref, def)
  }
  return def
}

export function modelUrl(ref: ModelRef): string {
  const def = modelDef(ref)
  return `/assets/${def.pack}/${def.file}.glb`
}

/** Final scale applied to a model: pack scale x model scale x piece scale. */
export function modelScale(ref: ModelRef, pieceScale: number | Vec3 = 1): Vec3 {
  const def = modelDef(ref)
  const base = PACK_RULES[def.pack].scale
  const ms = def.scale ?? 1
  const toV = (s: number | Vec3): Vec3 => (typeof s === 'number' ? [s, s, s] : s)
  const a = toV(ms)
  const b = toV(pieceScale)
  return [base * a[0] * b[0], base * a[1] * b[1], base * a[2] * b[2]]
}
