// Player movement: screen-relative input mapped through the fixed isometric yaw, with
// tile collision and faster movement on paths (player-character spec).
import { on } from '../commands'
import { spaceFor } from '../inventory'
import type { SimContext } from '../sim'
import { townSquare } from '../square'
import { system } from '../systems'
import { abilityLabel, hasAbility } from '../tiers'
import { TICK_HZ, TUNING } from '../tuning'
import type { GameState, Player } from '../types'
import { isWalkable, tileSpeed } from '../world'
import { pickUpPile } from './items'

const INV_SQRT2 = Math.SQRT1_2

/**
 * Screen axes -> world ground direction for the 45° isometric camera.
 * Screen up (W) = world (-1, -1)/√2; screen right (D) = world (1, -1)/√2.
 */
export function screenToWorld(sx: number, sy: number): [number, number] {
  const wx = (sx - sy) * INV_SQRT2
  const wz = (-sx - sy) * INV_SQRT2
  const len = Math.hypot(wx, wz)
  return len > 1 ? [wx / len, wz / len] : [wx, wz]
}

function blockedAt(s: GameState, x: number, z: number, r: number): boolean {
  // Check the four corners of the player's bounding square.
  for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r]] as const) {
    if (!isWalkable(s, Math.floor(x + ox), Math.floor(z + oz))) return true
  }
  return false
}

export function movePlayer(s: GameState, p: Player): void {
  const [dx, dz] = screenToWorld(p.moveX, p.moveY)
  const mag = Math.hypot(dx, dz)
  p.moving = false
  if (mag < 1e-3 || p.acting > 0) return
  const speed = (TUNING.playerSpeed * tileSpeed(s, Math.floor(p.x), Math.floor(p.z))) / TICK_HZ
  const r = TUNING.playerRadius
  const nx = p.x + dx * speed
  const nz = p.z + dz * speed
  // Axis-separated so the player slides along walls and shores.
  if (!blockedAt(s, nx, p.z, r)) p.x = nx
  if (!blockedAt(s, p.x, nz, r)) p.z = nz
  p.facing = Math.atan2(dx, dz)
  p.moving = true
}

/** Industry tier 2: walking over a pile picks it up when the backpack has room, as E would. */
export function autoPickup(s: GameState, p: Player, ctx: SimContext): void {
  if (!p.moving || !hasAbility(s, 'autoPickup')) return
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'pile') continue
    const d = Math.hypot(e.x - p.x, e.z - p.z)
    if (e.droppedBy === p.id) {
      // A pile this player dropped stays put until they have stepped clear of it once.
      if (d > TUNING.autoPickupClearRadius) delete e.droppedBy
      continue
    }
    if (d > TUNING.autoPickupRadius) continue
    if (spaceFor(p.backpack, e.item) === 0) continue // no room: leave it, without a notice every step
    pickUpPile(s, p.id, e, ctx)
  }
}

system(10, (s, ctx) => {
  for (const p of Object.values(s.players)) {
    if (p.cooldown > 0) p.cooldown--
    if (p.acting > 0) p.acting--
    movePlayer(s, p)
    autoPickup(s, p, ctx)
  }
})

// ---------------------------------------------------------------------------------------------
// Quick travel (Tourism tier 2): H or the Town panel puts the mayor on the square at once.

export const QUICK_TRAVEL_LOCKED = `Quick travel unlocks at ${abilityLabel('quickTravel')}`
on('travelToSquare', (s, _cmd, _ctx, p) => {
  if (!hasAbility(s, 'quickTravel')) return QUICK_TRAVEL_LOCKED
  const sq = townSquare(s)
  if (!sq) return 'There is no Town Square'
  // The nearest square tile no one else is standing on.
  const others = Object.values(s.players).filter((o) => o.id !== p.id)
  let best: [number, number] | null = null
  let bestD = Infinity
  for (let dz = 0; dz < sq.d; dz++) for (let dx = 0; dx < sq.w; dx++) {
    const x = sq.x + dx + 0.5
    const z = sq.z + dz + 0.5
    if (others.some((o) => Math.hypot(o.x - x, o.z - z) < 0.5)) continue
    const d = Math.hypot(p.x - x, p.z - z)
    if (d < bestD) { bestD = d; best = [x, z] }
  }
  if (!best) return 'The square is full'
  p.x = best[0]
  p.z = best[1]
  p.moving = false
})
