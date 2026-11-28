// Recipe workplaces (production-chains spec; visitors-and-chains, Decision 2): wheat fields and
// orchards that grow, the bakery and the craft workshop. Inputs wait in the building's `storage`,
// outputs in its `out`; the town's couriers bring one and take the other through the delivery queue.
import { BUILDINGS } from '../buildings'
import { on } from '../commands'
import { isWorked, staffOnDuty } from '../duty'
import { stat } from '../hooks'
import { addItem, countItem, removeItem, spaceFor } from '../inventory'
import { system } from '../systems'
import { buildingUnlockLabel, isRewardBuildingUnlocked } from '../tiers'
import { ITEMS, secs, TUNING } from '../tuning'
import { onInteractBuilding, startActing } from './interact'
import type { BuildingEntity, BuildingType, GameState, ItemKind, RecipeId } from '../types'

export interface Recipe {
  name: string
  inputs: Partial<Record<ItemKind, number>>
  outputs: Partial<Record<ItemKind, number>>
  ticks: number
  /** Only once this reward building is unlocked (apple pie needs Orchards). */
  gate?: BuildingType
}

export const RECIPES: Record<RecipeId, Recipe> = {
  wheat: { name: 'Wheat', inputs: {}, outputs: { wheat: 3 }, ticks: secs(30) },
  apples: { name: 'Apples', inputs: {}, outputs: { apple: 3 }, ticks: secs(40) },
  bread: { name: 'Bread', inputs: { wheat: 2 }, outputs: { bread: 1 }, ticks: secs(6) },
  applePie: { name: 'Apple pie', inputs: { apple: 2, wheat: 1 }, outputs: { applePie: 1 }, ticks: secs(10), gate: 'orchard' },
  lantern: { name: 'Lantern', inputs: { plank: 2, stone: 2 }, outputs: { lantern: 1 }, ticks: secs(8) },
  flowerPot: { name: 'Flower pot', inputs: { stone: 3, sapling: 1 }, outputs: { flowerPot: 1 }, ticks: secs(6) },
  birdhouse: { name: 'Birdhouse', inputs: { plank: 4 }, outputs: { birdhouse: 1 }, ticks: secs(6) },
}

const entries = <K extends string>(o: Partial<Record<K, number>>) => Object.entries(o) as [K, number][]

export const isRecipeWorkplace = (b: BuildingEntity): boolean => !!BUILDINGS[b.type].recipes

/** The recipe a building is making, or null if it has none. */
export function recipeOf(b: BuildingEntity): Recipe | null {
  return b.recipe ? RECIPES[b.recipe] : null
}

/** The recipe's gate is met (sandbox meets every gate). */
export function recipeAvailable(s: GameState, id: RecipeId): boolean {
  const gate = RECIPES[id].gate
  return !gate || isRewardBuildingUnlocked(s, gate)
}

/** The current recipe's inputs, as items. */
export function recipeInputs(b: BuildingEntity): ItemKind[] {
  const r = recipeOf(b)
  return r ? entries(r.inputs).map(([item]) => item) : []
}

function hasInputs(b: BuildingEntity, r: Recipe): boolean {
  return entries(r.inputs).every(([item, n]) => countItem(b.storage, item) >= n)
}

function roomForOutputs(b: BuildingEntity, r: Recipe): boolean {
  return entries(r.outputs).every(([item, n]) => spaceFor(b.out, item) >= n)
}

/** Why a recipe workplace isn't making anything right now, or null if it can (for the panel and the card). */
export function recipeProblem(s: GameState, b: BuildingEntity): string | null {
  const r = recipeOf(b)
  if (!r || !b.recipe) return 'Choose what to make'
  if (!recipeAvailable(s, b.recipe)) return `${r.name} unlocks at ${buildingUnlockLabel(r.gate as BuildingType)}`
  if (!roomForOutputs(b, r)) return 'Output full: build a crate'
  if (!hasInputs(b, r)) return `Waiting for ${entries(r.inputs).map(([item]) => ITEMS[item].name.toLowerCase()).join(' and ')}`
  return null
}

// Recipe workplaces make goods only while worked, with the inputs in hand and room for the outputs.
// Progress pauses (not resets) while unworked or full, as the sawmill's does.
system(52, (s, ctx) => {
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'building' || !e.recipe) continue
    const r = RECIPES[e.recipe]
    if (!recipeAvailable(s, e.recipe) || !hasInputs(e, r)) {
      e.progress = 0
      continue
    }
    if (!roomForOutputs(e, r) || !isWorked(s, e)) continue
    for (const w of staffOnDuty(s, e)) w.acting = 2 // visibly at work
    e.progress++
    if (e.progress < r.ticks) continue
    e.progress = 0
    for (const [item, n] of entries(r.inputs)) removeItem(e.storage, item, n)
    for (const [item, n] of entries(r.outputs)) {
      addItem(e.out, item, n)
      e.today += n
      stat(s, `made:${item}`, n)
      ctx.emit({ type: 'made', buildingId: e.id, item, qty: n })
    }
  }
})

on('setRecipe', (s, cmd) => {
  const b = s.entities[cmd.buildingId]
  if (!b || b.kind !== 'building' || !BUILDINGS[b.type].recipes) return 'That workplace has no recipes'
  if (!BUILDINGS[b.type].recipes?.includes(cmd.recipe)) return `A ${BUILDINGS[b.type].name.toLowerCase()} can't make that`
  if (!recipeAvailable(s, cmd.recipe)) return `${RECIPES[cmd.recipe].name} unlocks at ${buildingUnlockLabel(RECIPES[cmd.recipe].gate as BuildingType)}`
  if (b.recipe === cmd.recipe) return
  b.recipe = cmd.recipe
  b.progress = 0 // inputs for the old recipe stay put; couriers take them back to storage
})

// E at a recipe workplace: put in what its recipe uses from the backpack, then take what is ready.
// With nothing to give or take, it opens the Manage panel, as at the sawmill.
for (const type of Object.keys(BUILDINGS) as BuildingType[]) {
  if (!BUILDINGS[type].recipes) continue
  onInteractBuilding(type, (_s, p, b, ctx) => {
    let moved = 0
    for (const item of recipeInputs(b)) {
      const room = Math.min(spaceFor(b.storage, item), TUNING.recipeInputTarget - countItem(b.storage, item))
      const n = Math.min(room, countItem(p.backpack, item))
      if (n <= 0) continue
      removeItem(p.backpack, item, n)
      addItem(b.storage, item, n)
      moved += n
    }
    const ready = [...new Set(b.out.flatMap((sl) => (sl ? [sl.item] : [])))]
    for (const item of ready) {
      const n = addItem(p.backpack, item, countItem(b.out, item))
      if (n <= 0) continue
      removeItem(b.out, item, n)
      p.carried = item
      moved += n
    }
    if (moved === 0) {
      ctx.emit({ type: 'openPanel', playerId: p.id, targetId: b.id })
      return
    }
    if (p.carried && countItem(p.backpack, p.carried) === 0) p.carried = p.backpack.find(Boolean)?.item ?? null
    startActing(p, 6)
    ctx.emit({ type: 'deliver', x: b.x + b.w / 2, z: b.z + b.d / 2 })
  })
}
