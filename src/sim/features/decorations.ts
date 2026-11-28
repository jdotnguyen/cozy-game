// Decoration sets: pieces bought with coins and placed at once, unlocked by the town bars
// (decorations spec; design.md, Decision 4). Remove refunds the price (pickUpBuilding) and the move
// tool works unchanged, both in features/building.
import { rotatedSize } from '../buildings'
import { on } from '../commands'
import { makeBuilding } from '../construct'
import { decorDef } from '../decor'
import { stat } from '../hooks'
import { placementProblem, shovePiles } from './building'
import { BAR_NAMES, decorSetTier, isDecorSetUnlocked } from './progression'

/** "Culture tier 1": what unlocks a set, for locked entries and rejections. */
export function unlockLabel(set: Parameters<typeof decorSetTier>[0]): string {
  const at = decorSetTier(set)
  return at ? `${BAR_NAMES[at.bar]} tier ${at.tier}` : 'a later version'
}

export const NOT_ENOUGH_COINS = 'Not enough coins'

on('placeDecoration', (s, cmd, ctx) => {
  const def = decorDef(cmd.decor)
  if (!def) return 'Unknown decoration'
  if (!isDecorSetUnlocked(s, def.set)) return `${def.name} unlocks at ${unlockLabel(def.set)}`
  const problem = placementProblem(s, 'decor', cmd.x, cmd.z, cmd.rot, undefined, cmd.decor)
  if (problem) return problem
  if (s.coins < def.price) return NOT_ENOUGH_COINS
  const [w, d] = rotatedSize('decor', cmd.rot, cmd.decor)
  if (!def.walkable) shovePiles(s, cmd.x, cmd.z, w, d)
  s.coins -= def.price
  makeBuilding(s, 'decor', cmd.x, cmd.z, cmd.rot, 0, cmd.decor)
  stat(s, 'placed:decor')
  ctx.emit({ type: 'place', x: cmd.x + w / 2, z: cmd.z + d / 2 })
})
