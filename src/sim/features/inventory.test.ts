import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { addItem, countItem, emptySlots, removeItem, spaceFor } from '../inventory'
import { exec, makeSim, P, player, rejection } from '../testing'
import type { PileEntity } from '../types'
import { dropPile } from './items'

describe('backpack', () => {
  it('stacks into an existing slot up to 99', () => {
    const slots = emptySlots(8)
    addItem(slots, 'log', 40)
    addItem(slots, 'log', 30)
    expect(slots[0]).toEqual({ item: 'log', qty: 70 })
    expect(slots.filter(Boolean)).toHaveLength(1)
  })

  it('overflows into an empty slot past 99', () => {
    const slots = emptySlots(8)
    addItem(slots, 'log', 99)
    const added = addItem(slots, 'log', 5)
    expect(added).toBe(5)
    expect(slots[0]).toEqual({ item: 'log', qty: 99 })
    expect(slots[1]).toEqual({ item: 'log', qty: 5 })
  })

  it('counts space and removes across stacks', () => {
    const slots = emptySlots(2)
    addItem(slots, 'plank', 120)
    expect(spaceFor(slots, 'plank')).toBe(78)
    expect(spaceFor(slots, 'log')).toBe(0)
    expect(removeItem(slots, 'plank', 100)).toBe(100)
    expect(countItem(slots, 'plank')).toBe(20)
  })

  it('a full backpack leaves the item in the world and shows a notice', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const fill = ['log', 'stone', 'sapling', 'bench', 'birdhouse', 'fence', 'sawdust', 'log'] as const
    fill.forEach((it, i) => (p.backpack[i] = { item: it, qty: 99 }))
    const pile = dropPile(s, p.x + 0.6, p.z, 'plank', 5) as PileEntity
    const ev = exec(sim, { type: 'interact', playerId: P, targetId: pile.id })
    expect(s.entities[pile.id]).toBeDefined()
    expect(pile.qty).toBe(5)
    expect(ev.some((e) => e.type === 'notice' && e.text === 'Backpack full')).toBe(true)
    expect(rejection(ev)).toBeUndefined()
  })

  it('picking up a pile adds it to the backpack and removes the pile', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const pile = dropPile(s, p.x + 0.6, p.z, 'log', 3) as PileEntity
    exec(sim, { type: 'interact', playerId: P, targetId: pile.id })
    expect(countItem(p.backpack, 'log')).toBe(3)
    expect(s.entities[pile.id]).toBeUndefined()
    expect(p.carried).toBe('log')
  })

  it('drop a stack, then pick it up again', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    p.backpack[2] = { item: 'stone', qty: 10 }
    exec(sim, { type: 'dropStack', playerId: P, slot: 2 })
    expect(p.backpack[2]).toBeNull()
    const piles = Object.values(s.entities).filter((e) => e.kind === 'pile') as PileEntity[]
    expect(piles).toHaveLength(1)
    expect(piles[0]).toMatchObject({ item: 'stone', qty: 10 })
    exec(sim, { type: 'interact', playerId: P, targetId: piles[0]?.id })
    expect(countItem(p.backpack, 'stone')).toBe(10)
  })

  it('dropping an empty slot is rejected', () => {
    const sim = makeSim()
    expect(rejection(exec(sim, { type: 'dropStack', playerId: P, slot: 0 }))).toBe('That slot is empty')
  })
})

describe('storage crates', () => {
  function setup() {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const crate = makeBuilding(s, 'crate', Math.floor(p.x) + 1, Math.floor(p.z))
    return { sim, s, p, crate }
  }

  it('E deposits the carried logs into the crate', () => {
    const { sim, p, crate } = setup()
    p.backpack[0] = { item: 'log', qty: 30 }
    p.carried = 'log'
    exec(sim, { type: 'interact', playerId: P, targetId: crate.id })
    expect(countItem(p.backpack, 'log')).toBe(0)
    expect(countItem(crate.storage, 'log')).toBe(30)
  })

  it('withdraws into the backpack, up to the available space', () => {
    const { sim, p, crate } = setup()
    crate.storage[0] = { item: 'plank', qty: 99 }
    crate.storage[1] = { item: 'plank', qty: 50 }
    for (let i = 0; i < 7; i++) p.backpack[i] = { item: 'stone', qty: 99 } // one free slot
    exec(sim, { type: 'storageTransfer', playerId: P, id: crate.id, item: 'plank', qty: 149, dir: 'out' })
    expect(countItem(p.backpack, 'plank')).toBe(99)
    expect(countItem(crate.storage, 'plank')).toBe(50)
  })

  it('deposit via the panel moves the requested amount', () => {
    const { sim, p, crate } = setup()
    p.backpack[0] = { item: 'log', qty: 30 }
    exec(sim, { type: 'storageTransfer', playerId: P, id: crate.id, item: 'log', qty: 10, dir: 'in' })
    expect(countItem(p.backpack, 'log')).toBe(20)
    expect(countItem(crate.storage, 'log')).toBe(10)
  })

  it('rejects withdrawing what the crate does not hold', () => {
    const { sim, crate } = setup()
    expect(rejection(exec(sim, { type: 'storageTransfer', playerId: P, id: crate.id, item: 'log', qty: 1, dir: 'out' }))).toBe('The crate has none of that')
  })
})
