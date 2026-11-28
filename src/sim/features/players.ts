// Players joining and leaving a running town (game-simulation spec; online-coop design, Decision 5).
// Only the host admits players. A guest who leaves is kept as away, with their backpack, until
// they rejoin from the same device.
import { on } from '../commands'
import { emptySlots } from '../inventory'
import { TUNING } from '../tuning'
import { townSquare } from '../square'
import type { GameState, Player, PlayerId } from '../types'
import { isWalkable, presentPlayers } from '../world'

export { presentPlayers }

export const NAME_MAX = 16

/** Trim and cap a player name; empty names fall back to "Friend". */
export function cleanName(name: unknown): string {
  const n = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) : ''
  return n || 'Friend'
}

/**
 * The free Town Square tile nearest to (x, z) that no other present player stands on, or null
 * when there is no square or it is full.
 */
export function freeSquareSpot(s: GameState, x: number, z: number, except: PlayerId | null): [number, number] | null {
  const sq = townSquare(s)
  if (!sq) return null
  const others = presentPlayers(s).filter((o) => o.id !== except)
  let best: [number, number] | null = null
  let bestD = Infinity
  for (let dz = 0; dz < sq.d; dz++) for (let dx = 0; dx < sq.w; dx++) {
    const tx = sq.x + dx + 0.5
    const tz = sq.z + dz + 0.5
    if (others.some((o) => Math.hypot(o.x - tx, o.z - tz) < 0.5)) continue
    const d = Math.hypot(x - tx, z - tz)
    if (d < bestD) { bestD = d; best = [tx, tz] }
  }
  return best
}

/** Where a new guest appears: by the square, or else the nearest walkable tile to spawn. */
function arrivalSpot(s: GameState): [number, number] {
  const sx = s.map.spawnX + 0.5
  const sz = s.map.spawnZ + 0.5
  const sq = freeSquareSpot(s, sx, sz, null)
  if (sq) return sq
  for (let r = 0; r < Math.max(s.map.w, s.map.h); r++) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue
      const x = s.map.spawnX + dx
      const z = s.map.spawnZ + dz
      if (isWalkable(s, x, z) && !presentPlayers(s).some((o) => Math.hypot(o.x - x - 0.5, o.z - z - 0.5) < 0.5)) return [x + 0.5, z + 0.5]
    }
  }
  return [sx, sz]
}

on('playerJoin', (s, cmd, ctx, p) => {
  if (p.id !== s.host) return 'Only the host can let players in'
  const name = cleanName(cmd.name)
  if (cmd.key === null) {
    p.name = name
    return
  }
  if (typeof cmd.key !== 'string' || !cmd.key) return 'Missing player key'
  const character = typeof cmd.character === 'string' && cmd.character ? cmd.character : p.character
  const known = Object.values(s.players).find((o) => o.key === cmd.key)
  if (known && !known.away) return 'That player is already in town'
  const g = known ?? createGuest(s, cmd.key, character)
  g.name = name
  g.character = character
  g.away = false
  g.moveX = 0
  g.moveY = 0
  g.moving = false
  if (known) {
    // Back where they left, unless something was built there since.
    if (!isWalkable(s, Math.floor(g.x), Math.floor(g.z))) [g.x, g.z] = arrivalSpot(s)
  }
  ctx.emit({ type: 'playerJoined', playerId: g.id, name, rejoin: !!known })
})

on('playerLeave', (s, cmd, ctx, p) => {
  if (p.id !== s.host) return 'Only the host can do that'
  const g = s.players[cmd.guestId]
  if (!g || g.away) return
  if (g.id === s.host) return 'The host cannot leave their own town'
  g.away = true
  g.moveX = 0
  g.moveY = 0
  g.moving = false
  g.acting = 0
  ctx.emit({ type: 'playerLeft', playerId: g.id, name: g.name })
})

function createGuest(s: GameState, key: string, character: string): Player {
  const id = `g${s.nextGuest++}`
  const [x, z] = arrivalSpot(s)
  const g = makePlayer(id, character, x, z)
  g.key = key
  s.players[id] = g
  return g
}

/** A fresh player with an empty backpack. */
export function makePlayer(id: PlayerId, character: string, x: number, z: number, name = 'Mayor'): Player {
  return {
    id, name, away: false, key: null, character, x, z, facing: 0, moveX: 0, moveY: 0, moving: false,
    backpack: emptySlots(TUNING.backpackSlots), activeSlot: 0, carried: null, cooldown: 0, acting: 0,
  }
}
