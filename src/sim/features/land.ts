// Land areas: buy neighbouring areas for coins (land-ownership spec).
import { on } from '../commands'
import { TUNING } from '../tuning'
import type { GameState } from '../types'

export function landPrice(s: GameState): number {
  return TUNING.landBasePrice + TUNING.landPriceStep * s.land.purchases
}

export function areaBordersOwned(s: GameState, area: number): boolean {
  const { cols, rows, owned } = s.land
  const ax = area % cols
  const az = Math.floor(area / cols)
  const n = [
    [ax - 1, az], [ax + 1, az], [ax, az - 1], [ax, az + 1],
  ] as const
  return n.some(([x, z]) => x >= 0 && z >= 0 && x < cols && z < rows && owned[z * cols + x])
}

/** Areas the player could buy right now (ignoring coins). */
export function buyableAreas(s: GameState): number[] {
  const out: number[] = []
  for (let a = 0; a < s.land.owned.length; a++) if (!s.land.owned[a] && areaBordersOwned(s, a)) out.push(a)
  return out
}

on('buyArea', (s, cmd, ctx) => {
  const a = cmd.area
  if (!Number.isInteger(a) || a < 0 || a >= s.land.owned.length) return 'No such land area'
  if (s.land.owned[a]) return 'You already own this land'
  if (!areaBordersOwned(s, a)) return 'You can only buy land next to land you own'
  const price = landPrice(s)
  if (s.coins < price) return `Not enough coins: costs ${price}, you need ${price - s.coins} more`
  s.coins -= price
  s.land.owned[a] = true
  s.land.purchases++
  ctx.emit({ type: 'areaBought', area: a })
})
