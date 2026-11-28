// Sawmill (logs -> planks + sawdust) and carpentry bench (planks -> decorations) (wood-production spec).
import { on } from '../commands'
import { isWorked, staffOnDuty } from '../duty'
import { stat } from '../hooks'
import { addItem, countItem, removeItem, spaceFor } from '../inventory'
import type { SimContext } from '../sim'
import { system } from '../systems'
import { TUNING } from '../tuning'
import type { BuildingEntity, GameState, Player } from '../types'
import { distanceToEntity } from '../world'
import { onInteractBuilding, startActing } from './interact'
import { dropPile } from './items'
import { PANEL_REACH } from './storage'

/** Put logs into a sawmill. Returns how many were accepted. */
export function feedSawmill(b: BuildingEntity, logs: number): number {
  const n = Math.max(0, Math.min(logs, TUNING.sawmillInputCap - b.logsIn))
  b.logsIn += n
  return n
}

/** Take planks out of a sawmill into slots. Returns how many were taken. */
export function collectPlanks(b: BuildingEntity, into: Player['backpack'], max = Infinity): number {
  const n = Math.min(b.planksOut, spaceFor(into, 'plank'), max)
  if (n <= 0) return 0
  addItem(into, 'plank', n)
  b.planksOut -= n
  return n
}

onInteractBuilding('sawmill', (s, p, b, ctx) => {
  const logs = countItem(p.backpack, 'log')
  const fed = logs > 0 ? feedSawmill(b, logs) : 0
  if (fed > 0) {
    removeItem(p.backpack, 'log', fed)
    stat(s, 'logsSawn', fed)
  }
  const got = collectPlanks(b, p.backpack)
  if (got > 0) p.carried = 'plank'
  if (fed === 0 && got === 0) {
    if (logs > 0 && b.logsIn >= TUNING.sawmillInputCap) return 'The sawmill is full of logs'
    ctx.emit({ type: 'openPanel', playerId: p.id, targetId: b.id })
    return
  }
  if (p.carried === 'log' && countItem(p.backpack, 'log') === 0) p.carried = p.backpack.find(Boolean)?.item ?? null
  startActing(p, 6)
  const [cx, cz] = [b.x + b.w / 2, b.z + b.d / 2]
  ctx.emit(fed > 0 ? { type: 'sawmillLoaded', logs: fed, x: cx, z: cz } : { type: 'deliver', x: cx, z: cz })
})

// Sawmills process one log at a time, but only while worked: a sawyer on duty or a player in
// reach (wood-production spec). Planks wait for collection; sawdust never blocks production.
system(50, (s) => {
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'building' || e.type !== 'sawmill') continue
    if (e.logsIn <= 0) {
      e.progress = 0
      continue
    }
    if (e.planksOut + TUNING.planksPerLog > TUNING.sawmillOutputCap) continue // output full: wait
    if (!isWorked(s, e)) continue // paused, keeping its progress
    for (const r of staffOnDuty(s, e)) r.acting = 2 // sawyers visibly at work
    e.progress++
    if (e.progress >= TUNING.sawmillTicksPerLog) {
      e.progress = 0
      e.logsIn--
      e.planksOut += TUNING.planksPerLog
      e.sawdust += TUNING.sawdustPerLog
      e.today += TUNING.planksPerLog
      stat(s, 'planksMade', TUNING.planksPerLog)
      stat(s, 'sawn:plank', TUNING.planksPerLog)
    }
  }
})

// ---------------------------------------------------------------------------------------------
// Carpentry

on('craft', (s, cmd, ctx, p) => {
  const b = s.entities[cmd.benchId]
  if (!b || b.kind !== 'building' || b.type !== 'carpentryBench') return 'That is not a carpentry bench'
  if (distanceToEntity(b, p.x, p.z) > PANEL_REACH) return 'Too far away'
  const recipe = TUNING.recipes[cmd.item]
  if (!recipe) return 'Unknown recipe'
  if (b.craft) return 'The bench is busy'
  const have = countItem(p.backpack, 'plank')
  if (have < recipe.planks) return `Needs ${recipe.planks} planks (you have ${have})`
  removeItem(p.backpack, 'plank', recipe.planks)
  b.craft = { item: cmd.item, remaining: recipe.ticks, playerId: p.id }
  ctx.emit({ type: 'deliver', x: b.x + b.w / 2, z: b.z + b.d / 2 })
})

onInteractBuilding('carpentryBench', (_s, p, b, ctx) => {
  ctx.emit({ type: 'openPanel', playerId: p.id, targetId: b.id })
})

function finishCraft(s: GameState, b: BuildingEntity, ctx: SimContext) {
  const c = b.craft
  if (!c) return
  b.craft = null
  const p = s.players[c.playerId]
  const added = p ? addItem(p.backpack, c.item, 1) : 0
  if (added === 0) dropPile(s, b.x + b.w / 2, b.z + b.d + 0.4, c.item, 1)
  else if (p) p.carried = c.item
  stat(s, `crafted:${c.item}`)
  stat(s, 'crafted')
  ctx.emit({ type: 'crafted', item: c.item, playerId: c.playerId })
}

system(51, (s, ctx) => {
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'building' || e.type !== 'carpentryBench' || !e.craft) continue
    e.craft.remaining--
    if (e.craft.remaining <= 0) finishCraft(s, e, ctx)
  }
})
