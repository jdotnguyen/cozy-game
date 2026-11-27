import { describe, expect, it } from 'vitest'
import { exec, makeSim, P, player, rejection } from '../testing'
import type { GameState, TreeEntity } from '../types'
import { addEntity, newId } from '../world'
import { findInteractTarget } from './interact'
import { dropPile } from './items'

function clearAround(s: GameState) {
  // The spawn clearing is free; put the player in its middle facing +x.
  const p = player(s)
  p.x = s.map.spawnX + 0.5
  p.z = s.map.spawnZ + 0.5
  p.facing = Math.PI / 2
  return p
}

function tree(s: GameState, x: number, z: number): TreeEntity {
  return addEntity<TreeEntity>(s, { id: newId(s), kind: 'tree', x, z, stage: 'tree', hp: 3, grow: 0, growTotal: 0, planted: false, variant: 0 })
}

describe('interaction targeting', () => {
  it('picks the nearest interactable within reach', () => {
    const s = makeSim().getState()
    const p = clearAround(s)
    const far = tree(s, Math.floor(p.x) + 2, Math.floor(p.z))
    const near = tree(s, Math.floor(p.x) + 1, Math.floor(p.z))
    expect(findInteractTarget(s, p)?.id).toBe(near.id)
    expect(far.id).not.toBe(near.id)
  })

  it('prefers what is in front of the player at equal distance', () => {
    const s = makeSim().getState()
    const p = clearAround(s)
    const behind = tree(s, Math.floor(p.x) - 1, Math.floor(p.z))
    const ahead = tree(s, Math.floor(p.x) + 1, Math.floor(p.z))
    expect(findInteractTarget(s, p)?.id).toBe(ahead.id)
    p.facing = -Math.PI / 2
    expect(findInteractTarget(s, p)?.id).toBe(behind.id)
  })

  it('ignores things out of reach and stumps', () => {
    const s = makeSim().getState()
    const p = clearAround(s)
    tree(s, Math.floor(p.x) + 4, Math.floor(p.z))
    const stump = tree(s, Math.floor(p.x) + 1, Math.floor(p.z))
    stump.stage = 'stump'
    expect(findInteractTarget(s, p)).toBeNull()
  })

  it('a pile next to the player is targetable', () => {
    const s = makeSim().getState()
    const p = clearAround(s)
    const pile = dropPile(s, p.x + 0.5, p.z, 'log', 3)
    expect(findInteractTarget(s, p)?.id).toBe(pile?.id)
  })

  it('pressing E with nothing in reach does nothing and shows no error', () => {
    const sim = makeSim()
    clearAround(sim.getState())
    const ev = exec(sim, { type: 'interact', playerId: P })
    expect(rejection(ev)).toBeUndefined()
    expect(ev.filter((e) => e.type === 'notice')).toEqual([])
  })

  it('pressing E chops the highlighted tree and plays the interact action', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = clearAround(s)
    const t = tree(s, Math.floor(p.x) + 1, Math.floor(p.z))
    const ev = exec(sim, { type: 'interact', playerId: P })
    expect(t.hp).toBe(2)
    expect(ev.some((e) => e.type === 'chop')).toBe(true)
    expect(p.acting).toBeGreaterThan(0)
  })
})
