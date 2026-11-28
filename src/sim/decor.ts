// Decoration sets and pieces: pure data (decorations spec; design.md, Decision 4). Sets are unlocked
// by odd bar tiers (features/progression); pieces are placed with placeDecoration (features/decorations).
import type { Bar, DecorId } from './types'

export interface DecorSetDef {
  name: string
  bar: Bar
}

/** The 18 shipped sets: tiers 1, 3 and 5 of every bar (design.md, tier table). */
export const DECOR_SETS = {
  gardenSeating: { name: 'Garden seating', bar: 'comfort' },
  lamplight: { name: 'Lamplight', bar: 'comfort' },
  picnic: { name: 'Picnic', bar: 'comfort' },
  marketDressing: { name: 'Market dressing', bar: 'commerce' },
  signsBins: { name: 'Signs & bins', bar: 'commerce' },
  cafeTerrace: { name: 'Café terrace', bar: 'commerce' },
  wildflowers: { name: 'Wildflowers', bar: 'nature' },
  rockGarden: { name: 'Rock garden', bar: 'nature' },
  woodland: { name: 'Woodland', bar: 'nature' },
  workyard: { name: 'Workyard', bar: 'industry' },
  toolshed: { name: 'Toolshed', bar: 'industry' },
  yardMachinery: { name: 'Yard machinery', bar: 'industry' },
  statues: { name: 'Statues', bar: 'culture' },
  gardenArt: { name: 'Garden art', bar: 'culture' },
  readingNook: { name: 'Reading nook', bar: 'culture' },
  welcome: { name: 'Welcome', bar: 'tourism' },
  park: { name: 'Park', bar: 'tourism' },
  campsite: { name: 'Campsite', bar: 'tourism' },
} as const satisfies Record<string, DecorSetDef>

export type DecorSetId = keyof typeof DECOR_SETS

export interface DecorDef {
  name: string
  set: DecorSetId
  /** Model id from the asset manifest. */
  model: string
  /** Footprint (w, d) in tiles at rotation 0. */
  size: readonly [number, number]
  /** Flat pieces (flowers, grass) can be walked over and don't block pathing. */
  walkable: boolean
  price: number
  /** What a placed piece adds to the bars: its set's bar, and a second bar only where the set says so. */
  bars: Partial<Record<Bar, number>>
}

/** Price and bar value by the tier that unlocks the set (design.md, Decision 1: a piece is worth 3-8). */
const TIER_PIECE = { 1: { price: 12, value: 3 }, 3: { price: 20, value: 5 }, 5: { price: 30, value: 8 } } as const

function piece(set: DecorSetId, tier: 1 | 3 | 5, name: string, model: string, opts: { walkable?: boolean; size?: readonly [number, number] } = {}): DecorDef {
  const { price, value } = TIER_PIECE[tier]
  return { name, set, model, size: opts.size ?? [1, 1], walkable: !!opts.walkable, price, bars: { [DECOR_SETS[set].bar]: value } }
}

const flat = { walkable: true }

/** Every decoration piece, by set (design.md, the tier table). Scales are settled in the lineup scene. */
export const DECOR: Record<DecorId, DecorDef> = {
  // Comfort
  cushionBench: piece('gardenSeating', 1, 'Cushioned bench', 'furniture/benchCushion'),
  roundedChair: piece('gardenSeating', 1, 'Rounded chair', 'furniture/chairRounded'),
  roundTable: piece('gardenSeating', 1, 'Round table', 'furniture/tableRound'),
  pottedPlant: piece('gardenSeating', 1, 'Potted plant', 'furniture/pottedPlant'),
  roundFloorLamp: piece('lamplight', 3, 'Round floor lamp', 'furniture/lampRoundFloor'),
  squareFloorLamp: piece('lamplight', 3, 'Square floor lamp', 'furniture/lampSquareFloor'),
  campfireStand: piece('lamplight', 3, 'Campfire stand', 'survival/campfire-stand'),
  planter: piece('lamplight', 3, 'Planter', 'suburban/planter'),
  picnicTable: piece('picnic', 5, 'Tablecloth table', 'furniture/tableCloth'),
  smallTent: piece('picnic', 5, 'Small tent', 'nature/tent_smallOpen'),
  stoneCampfire: piece('picnic', 5, 'Stone campfire', 'nature/campfire_stones'),
  logSeat: piece('picnic', 5, 'Log seat', 'nature/log'),
  // Commerce
  parasolA: piece('marketDressing', 1, 'Striped parasol', 'commercial/detail-parasol-a'),
  parasolB: piece('marketDressing', 1, 'Round parasol', 'commercial/detail-parasol-b'),
  marketBarrel: piece('marketDressing', 1, 'Barrel', 'survival/barrel'),
  largeBox: piece('marketDressing', 1, 'Large box', 'survival/box-large'),
  signpostSingle: piece('signsBins', 3, 'Signpost', 'survival/signpost-single'),
  trashcan: piece('signsBins', 3, 'Bin', 'furniture/trashcan'),
  parkBin: piece('signsBins', 3, 'Litter bin', 'coaster/trash'),
  chest: piece('signsBins', 3, 'Chest', 'survival/chest'),
  crossTable: piece('cafeTerrace', 5, 'Cross table', 'furniture/tableCross'),
  modernChair: piece('cafeTerrace', 5, 'Modern chair', 'furniture/chairModernCushion'),
  coffeeTable: piece('cafeTerrace', 5, 'Coffee table', 'furniture/tableCoffee'),
  smallPlant: piece('cafeTerrace', 5, 'Small plant', 'furniture/plantSmall1'),
  // Nature
  purpleFlowers: piece('wildflowers', 1, 'Purple flowers', 'nature/flower_purpleC', flat),
  redFlowers: piece('wildflowers', 1, 'Red flowers', 'nature/flower_redC', flat),
  yellowFlowers: piece('wildflowers', 1, 'Yellow flowers', 'nature/flower_yellowC', flat),
  bush: piece('wildflowers', 1, 'Bush', 'nature/plant_bush'),
  redMushrooms: piece('wildflowers', 1, 'Red mushrooms', 'nature/mushroom_redGroup', flat),
  flatRock: piece('rockGarden', 3, 'Flat rock', 'survival/rock-flat-grass', flat),
  topRock: piece('rockGarden', 3, 'Top rock', 'nature/rock_smallTopA'),
  detailedStump: piece('rockGarden', 3, 'Stump', 'nature/stump_roundDetailed'),
  leafyGrass: piece('rockGarden', 3, 'Leafy grass', 'nature/grass_leafsLarge', flat),
  logStack: piece('woodland', 5, 'Log stack', 'nature/log_stack'),
  oldStump: piece('woodland', 5, 'Old stump', 'nature/stump_old'),
  tallMushrooms: piece('woodland', 5, 'Tall mushrooms', 'nature/mushroom_tanTall'),
  largeBush: piece('woodland', 5, 'Large bush', 'nature/plant_bushLarge'),
  // Industry
  openBarrel: piece('workyard', 1, 'Open barrel', 'survival/barrel-open'),
  openBox: piece('workyard', 1, 'Open box', 'survival/box-open'),
  largeLogStack: piece('workyard', 1, 'Large log stack', 'nature/log_stackLarge', { size: [2, 1] }),
  bucket: piece('workyard', 1, 'Bucket', 'survival/bucket'),
  workbench: piece('toolshed', 3, 'Workbench', 'survival/workbench', { size: [2, 1] }),
  anvilBench: piece('toolshed', 3, 'Anvil bench', 'survival/workbench-anvil'),
  axe: piece('toolshed', 3, 'Axe', 'survival/tool-axe', flat),
  plankPile: piece('toolshed', 3, 'Plank pile', 'survival/resource-planks'),
  tank: piece('yardMachinery', 5, 'Tank', 'industrial/detail-tank'),
  solarPanel: piece('yardMachinery', 5, 'Solar panel', 'industrial/solar-panel-flat'),
  smallChimney: piece('yardMachinery', 5, 'Small chimney', 'industrial/chimney-small'),
  yardBarrel: piece('yardMachinery', 5, 'Barrel', 'survival/barrel'),
  // Culture
  statueHead: piece('statues', 1, 'Head statue', 'nature/statue_head'),
  statueColumn: piece('statues', 1, 'Column statue', 'nature/statue_column'),
  statueBlock: piece('statues', 1, 'Block statue', 'nature/statue_block'),
  ringStatue: piece('gardenArt', 3, 'Ring statue', 'nature/statue_ring'),
  brokenColumn: piece('gardenArt', 3, 'Broken column', 'nature/statue_columnDamaged'),
  largePot: piece('gardenArt', 3, 'Large pot', 'nature/pot_large'),
  smallPot: piece('gardenArt', 3, 'Small pot', 'nature/pot_small'),
  openBookcase: piece('readingNook', 5, 'Open bookcase', 'furniture/bookcaseOpen'),
  loungeChair: piece('readingNook', 5, 'Lounge chair', 'furniture/loungeChair'),
  relaxChair: piece('readingNook', 5, 'Reclining chair', 'furniture/loungeChairRelax'),
  radio: piece('readingNook', 5, 'Radio', 'furniture/radio'),
  // Tourism
  welcomeSign: piece('welcome', 1, 'Signpost', 'survival/signpost'),
  parkBench: piece('welcome', 1, 'Park bench', 'coaster/bench'),
  flowerBed: piece('welcome', 1, 'Flower bed', 'coaster/flowers', flat),
  grassTuft: piece('welcome', 1, 'Grass tuft', 'coaster/grass', flat),
  parkTree: piece('park', 3, 'Park tree', 'coaster/tree'),
  binPark: piece('park', 3, 'Bin', 'coaster/trash'),
  steps: piece('park', 3, 'Steps', 'coaster/path-steps', flat),
  infoStand: piece('park', 3, 'Information sign', 'nature/sign'),
  largeTent: piece('campsite', 5, 'Large tent', 'nature/tent_detailedOpen', { size: [2, 2] }),
  closedTent: piece('campsite', 5, 'Small tent', 'nature/tent_smallClosed'),
  logCampfire: piece('campsite', 5, 'Log campfire', 'nature/campfire_logs'),
  plankCampfire: piece('campsite', 5, 'Plank campfire', 'nature/campfire_planks'),
}

/** Pieces of a set, in table order. */
export function setPieces(set: DecorSetId): DecorId[] {
  return Object.keys(DECOR).filter((id) => DECOR[id]?.set === set)
}

/**
 * A decoration piece by id, or undefined. Only the table's own entries count, so an id such as
 * "toString" from a crafted command can't reach Object.prototype.
 */
export function decorDef(id: string | undefined): DecorDef | undefined {
  return id !== undefined && Object.hasOwn(DECOR, id) ? DECOR[id] : undefined
}
