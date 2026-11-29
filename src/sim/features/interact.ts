// Contextual interaction (E). The same target-finding function drives the renderer's highlight
// and the sim's interact command, so what is highlighted is what gets used (player-character spec).
import { on } from '../commands'
import type { SimContext } from '../sim'
import { TUNING } from '../tuning'
import type { BuildingEntity, BuildingType, Entity, GameState, Player } from '../types'
import { distanceToEntity, entityCenter } from '../world'

type Result = string | void
type KindHandler<E extends Entity> = (s: GameState, p: Player, e: E, ctx: SimContext) => Result
type Kind = Entity['kind']

const kindHandlers: Partial<Record<Kind, KindHandler<never>>> = {}
const kindFilters: Partial<Record<Kind, (s: GameState, p: Player, e: never) => boolean>> = {}
const buildingHandlers: Partial<Record<BuildingType, KindHandler<BuildingEntity>>> = {}
let fallback: ((s: GameState, p: Player, ctx: SimContext) => Result | 'none') | null = null

/** Register what E does on an entity kind, and optionally when that kind is a valid target. */
export function onInteract<K extends Kind>(
  kind: K,
  handler: KindHandler<Extract<Entity, { kind: K }>>,
  canTarget?: (s: GameState, p: Player, e: Extract<Entity, { kind: K }>) => boolean,
): void {
  kindHandlers[kind] = handler as KindHandler<never>
  if (canTarget) kindFilters[kind] = canTarget as (s: GameState, p: Player, e: never) => boolean
}

export function onInteractBuilding(type: BuildingType, handler: KindHandler<BuildingEntity>): void {
  buildingHandlers[type] = handler
}

/** What E does when nothing is in reach (e.g. plant the sapling in the active slot). Return 'none' to do nothing. */
export function onInteractNothing(fn: (s: GameState, p: Player, ctx: SimContext) => Result | 'none'): void {
  fallback = fn
}

function targetable(s: GameState, p: Player, e: Entity): boolean {
  if (e.kind === 'building') return !!buildingHandlers[e.type]
  if (!kindHandlers[e.kind]) return false
  const f = kindFilters[e.kind]
  return f ? f(s, p, e as never) : true
}

/** Nearest interactable within reach, preferring things in front of the player. */
export function findInteractTarget(s: GameState, p: Player): Entity | null {
  let best: Entity | null = null
  let bestScore = Infinity
  const fx = Math.sin(p.facing)
  const fz = Math.cos(p.facing)
  for (const e of Object.values(s.entities)) {
    const d = distanceToEntity(e, p.x, p.z)
    if (d > TUNING.interactReach) continue
    if (!targetable(s, p, e)) continue
    const [cx, cz] = entityCenter(e)
    const len = Math.hypot(cx - p.x, cz - p.z) || 1
    const facingDot = ((cx - p.x) * fx + (cz - p.z) * fz) / len // 1 = straight ahead
    const score = d - 0.35 * facingDot
    if (score < bestScore || (score === bestScore && best && e.id < best.id)) {
      best = e
      bestScore = score
    }
  }
  return best
}

on('interact', (s, cmd, ctx, p) => {
  if (p.cooldown > 0) return // holding E repeats at the action rate; extra presses are ignored
  let target: Entity | null
  if (cmd.targetId) {
    target = s.entities[cmd.targetId] ?? null
    if (!target) return 'That is no longer there'
    // A guest's walking is predicted on their screen, so the host allows them a little slack (online-coop design, Decision 7).
    const reach = TUNING.interactReach + (p.key ? TUNING.guestReachSlack : 0)
    if (distanceToEntity(target, p.x, p.z) > reach) return 'Too far away'
    if (!targetable(s, p, target)) return 'Nothing to do there'
  } else {
    target = findInteractTarget(s, p)
  }
  if (!target) {
    // Nothing in reach: no error (spec), unless the active item has a use here.
    const r = fallback?.(s, p, ctx)
    return r === 'none' ? undefined : r
  }
  const r = target.kind === 'building'
    ? buildingHandlers[target.type]?.(s, p, target, ctx)
    : (kindHandlers[target.kind] as KindHandler<Entity> | undefined)?.(s, p, target, ctx)
  if (r) return r // handlers validate before mutating, so a rejection leaves state untouched
  const [cx, cz] = entityCenter(target)
  if (Math.hypot(cx - p.x, cz - p.z) > 0.05) p.facing = Math.atan2(cx - p.x, cz - p.z)
  p.cooldown = TUNING.actionCooldownTicks
})

/** Mark the player as playing the interact animation. */
export function startActing(p: Player, ticks = 8): void {
  p.acting = ticks
}
