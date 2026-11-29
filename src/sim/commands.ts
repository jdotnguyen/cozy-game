// Command handlers. Each handler validates first and returns a rejection reason WITHOUT
// mutating state, or mutates and returns nothing (game-simulation spec).
import type { SimContext } from './sim'
import { TUNING } from './tuning'
import type { Command, CommandType, GameState, Player } from './types'

type Handler<T extends CommandType> = (s: GameState, cmd: Extract<Command, { type: T }>, ctx: SimContext, player: Player) => string | void

const handlers: { [K in CommandType]?: Handler<K> } = {}

/** Register a handler (feature modules call this at import time). */
export function on<T extends CommandType>(type: T, handler: Handler<T>): void {
  ;(handlers as Record<string, unknown>)[type] = handler
}

export function applyCommand(s: GameState, cmd: Command, ctx: SimContext): string | void {
  const player = s.players[cmd.playerId]
  if (!player) return 'Unknown player'
  if (player.away) return 'That player has left the town'
  const h = handlers[cmd.type] as Handler<CommandType> | undefined
  if (!h) return `Command ${cmd.type} is not available yet`
  return h(s, cmd as never, ctx, player)
}

const clamp1 = (v: number) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0)

on('setMoveInput', (_s, cmd, _ctx, p) => {
  p.moveX = clamp1(cmd.x)
  p.moveY = clamp1(cmd.y)
})

on('selectSlot', (_s, cmd, _ctx, p) => {
  if (!Number.isInteger(cmd.slot) || cmd.slot < 0 || cmd.slot >= TUNING.backpackSlots) return 'No such backpack slot'
  p.activeSlot = cmd.slot
})
