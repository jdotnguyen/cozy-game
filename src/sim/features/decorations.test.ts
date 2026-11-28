// Decorations spec (task 3.3).
import { describe, expect, it } from 'vitest'
import { DECOR, DECOR_SETS, setPieces, type DecorSetId } from '../decor'
import { findPath } from '../path'
import { blankTown, exec, P, rejection, run } from '../testing'
import { TICK_HZ } from '../tuning'
import type { BuildingEntity, GameState, RockEntity } from '../types'
import { addEntity, isWalkable, newId, tileIndex } from '../world'
import { NOT_ENOUGH_COINS, unlockLabel } from './decorations'
import { currentBars, TIER_THRESHOLDS } from './progression'

const at = (s: GameState, x: number, z: number) => s.entities[s.map.occupant[tileIndex(s, x, z)] as string] as BuildingEntity | undefined

function place(sim: ReturnType<typeof blankTown>['sim'], decor: string, x: number, z: number, rot: 0 | 1 | 2 | 3 = 0) {
  return rejection(exec(sim, { type: 'placeDecoration', playerId: P, decor, x, z, rot }))
}

describe('decoration sets', () => {
  it('18 sets of 3-5 pieces, each piece in a known set with a price and a value for its set’s bar', () => {
    expect(Object.keys(DECOR_SETS)).toHaveLength(18)
    for (const set of Object.keys(DECOR_SETS) as DecorSetId[]) {
      const pieces = setPieces(set)
      expect(pieces.length, set).toBeGreaterThanOrEqual(3)
      expect(pieces.length, set).toBeLessThanOrEqual(5)
    }
    for (const [id, def] of Object.entries(DECOR)) {
      expect(def.price, id).toBeGreaterThan(0)
      const v = def.bars[DECOR_SETS[def.set].bar] ?? 0
      expect(v, id).toBeGreaterThanOrEqual(3)
      expect(v, id).toBeLessThanOrEqual(8)
    }
  })

  it('Place a piece: 30 coins, a 12-coin flower clump on free owned land leaves 18', () => {
    const { sim, s } = blankTown()
    s.coins = 30
    expect(DECOR.purpleFlowers!.price).toBe(12)
    expect(place(sim, 'purpleFlowers', 20, 20)).toBeUndefined()
    const b = at(s, 20, 20)!
    expect(b.type).toBe('decor')
    expect(b.decor).toBe('purpleFlowers')
    expect(s.coins).toBe(18)
  })

  it('Can’t afford: 5 coins for a 12-coin piece is rejected with "Not enough coins", and nothing changes', () => {
    const { sim, s } = blankTown()
    s.coins = 5
    const before = JSON.stringify(s.entities)
    expect(place(sim, 'purpleFlowers', 20, 20)).toBe(NOT_ENOUGH_COINS)
    expect(s.coins).toBe(5)
    expect(JSON.stringify(s.entities)).toBe(before)
  })

  it('refuses names that only exist on Object.prototype, even in a sandbox town, without throwing', () => {
    const { sim, s } = blankTown() // sandbox: every set unlocked
    s.coins = 100
    for (const name of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
      expect(place(sim, name, 20, 20), name).toBe('Unknown decoration')
    }
    expect(s.coins).toBe(100)
  })

  it('follows building placement rules: owned land, not water, not on something else, with rotation', () => {
    const { sim, s } = blankTown()
    s.coins = 500
    s.land.owned.fill(false)
    expect(place(sim, 'statueHead', 20, 20)).toBe('You can only build on land you own')
    s.land.owned.fill(true)
    s.map.terrain[tileIndex(s, 21, 20)] = 2
    expect(place(sim, 'statueHead', 21, 20)).toBe('Cannot build on water')
    expect(place(sim, 'statueHead', 20, 20)).toBeUndefined()
    expect(place(sim, 'redFlowers', 20, 20)).toBe('Something is in the way')
    // A 2x1 piece turns with its rotation.
    expect(place(sim, 'workbench', 30, 30, 1)).toBeUndefined()
    const wb = at(s, 30, 30)!
    expect([wb.w, wb.d]).toEqual([1, 2])
    expect(at(s, 30, 31)?.id).toBe(wb.id)
  })

  it('Walk through flowers: a flower clump between the mayor and a tree can be walked across; a statue can’t', () => {
    const { sim, s } = blankTown()
    s.coins = 500
    // A wall of rocks with one gap at (20, 25); the flowers go in the gap.
    for (let x = 0; x < s.map.w; x++) if (x !== 20) addEntity<RockEntity>(s, { id: newId(s), kind: 'rock', x, z: 25, variant: 0, hits: 0 })
    expect(place(sim, 'yellowFlowers', 20, 25)).toBeUndefined()
    expect(isWalkable(s, 20, 25)).toBe(true)
    expect(findPath(s, 20, 20, [tileIndex(s, 20, 30)])).not.toBeNull()
    expect(place(sim, 'statueBlock', 20, 26)).toBeUndefined()
    expect(isWalkable(s, 20, 26)).toBe(false)
    expect(findPath(s, 20, 20, [tileIndex(s, 20, 30)])).toBeNull()
  })

  it('a flat piece can go where someone stands; an upright one can’t', () => {
    const { sim, s, p } = blankTown()
    s.coins = 500
    p.x = 40.5
    p.z = 40.5
    expect(place(sim, 'statueHead', 40, 40)).toBe('Someone is standing there')
    expect(place(sim, 'grassTuft', 40, 40)).toBeUndefined()
  })

  it('Refund: removing a 12-coin flower clump gives the 12 coins back; Move works', () => {
    const { sim, s } = blankTown()
    s.coins = 12
    expect(place(sim, 'redFlowers', 20, 20)).toBeUndefined()
    const b = at(s, 20, 20)!
    expect(rejection(exec(sim, { type: 'moveBuilding', playerId: P, id: b.id, x: 22, z: 22, rot: 0 }))).toBeUndefined()
    expect(at(s, 20, 20)).toBeUndefined()
    expect(at(s, 22, 22)?.id).toBe(b.id)
    expect(s.coins).toBe(0)
    expect(rejection(exec(sim, { type: 'pickUpBuilding', playerId: P, id: b.id }))).toBeUndefined()
    expect(s.entities[b.id]).toBeUndefined()
    expect(at(s, 22, 22)).toBeUndefined()
    expect(s.coins).toBe(12)
  })

  it('Statue for Culture: placing a Culture statue raises Culture by its value', () => {
    const { sim, s } = blankTown()
    s.coins = 100
    const before = currentBars(s).culture
    expect(place(sim, 'statueColumn', 20, 20)).toBeUndefined()
    expect(currentBars(s).culture - before).toBe(DECOR.statueColumn!.bars.culture)
    run(sim, TICK_HZ + 1)
    expect(s.progress.best.culture).toBeGreaterThanOrEqual(before + (DECOR.statueColumn!.bars.culture ?? 0))
  })

  it('Set unlocked: Nature tier 1 opens every Wildflowers piece; before that they are refused with what unlocks them', () => {
    const { sim, s } = blankTown()
    s.settings.everythingUnlocked = false
    s.coins = 500
    expect(unlockLabel('wildflowers')).toBe('Nature tier 1')
    expect(place(sim, 'purpleFlowers', 20, 20)).toBe('Purple flowers unlocks at Nature tier 1')
    s.progress.best.nature = TIER_THRESHOLDS[0]
    setPieces('wildflowers').forEach((id, k) => expect(place(sim, id, 20 + k * 2, 20), id).toBeUndefined())
    expect(place(sim, 'statueHead', 30, 30)).toBe('Head statue unlocks at Culture tier 1')
  })

  it('removing and re-placing a piece never raises a bar', () => {
    const { sim, s } = blankTown()
    s.coins = 100
    place(sim, 'statueHead', 20, 20)
    run(sim, TICK_HZ + 1)
    const best = { ...s.progress.best }
    for (let k = 0; k < 4; k++) {
      exec(sim, { type: 'pickUpBuilding', playerId: P, id: at(s, 20, 20)!.id })
      run(sim, TICK_HZ + 1)
      place(sim, 'statueHead', 20, 20)
      run(sim, TICK_HZ + 1)
    }
    expect(s.progress.best).toEqual(best)
    expect(s.coins).toBe(100 - DECOR.statueHead!.price)
  })
})
