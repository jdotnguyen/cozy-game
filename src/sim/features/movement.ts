// Player movement: screen-relative input mapped through the fixed isometric yaw, with
// tile collision and faster movement on paths (player-character spec).
import { system } from '../systems'
import { TICK_HZ, TUNING } from '../tuning'
import type { GameState, Player } from '../types'
import { isWalkable, tileSpeed } from '../world'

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

system(10, (s) => {
  for (const p of Object.values(s.players)) {
    if (p.cooldown > 0) p.cooldown--
    if (p.acting > 0) p.acting--
    movePlayer(s, p)
  }
})
