import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { countItem } from '../inventory'
import { exec, makeSim, P, player, rejection, run } from '../testing'
import { ITEMS, TUNING } from '../tuning'
import { tileIndex } from '../world'

describe('market stall', () => {
  it('depositing 10 planks adds 10 x the plank price at once, with coin feedback', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const stall = makeBuilding(s, 'marketStall', Math.floor(p.x) + 1, Math.floor(p.z) - 1)
    p.backpack[0] = { item: 'plank', qty: 10 }
    const ev = exec(sim, { type: 'interact', playerId: P, targetId: stall.id })
    expect(s.coins).toBe(10 * (ITEMS.plank.price as number))
    expect(countItem(p.backpack, 'plank')).toBe(0)
    expect(ev.some((e) => e.type === 'coins' && e.amount === 30)).toBe(true)
    expect(s.notebook.stats['coinsEarned']).toBe(30)
  })

  it('the highlighted slot decides what is sold, not the most valuable stack', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const stall = makeBuilding(s, 'marketStall', Math.floor(p.x) + 1, Math.floor(p.z) - 1)
    p.backpack[0] = { item: 'stone', qty: 3 }
    p.backpack[1] = { item: 'plank', qty: 10 }
    p.activeSlot = 0
    exec(sim, { type: 'interact', playerId: P, targetId: stall.id })
    expect(s.coins).toBe(3 * (ITEMS.stone.price as number))
    expect(countItem(p.backpack, 'plank')).toBe(10)
  })

  it('with an empty slot highlighted, it sells the item last picked up; decorations only when picked', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const stall = makeBuilding(s, 'marketStall', Math.floor(p.x) + 1, Math.floor(p.z) - 1)
    p.backpack[0] = { item: 'bench', qty: 1 }
    p.backpack[1] = { item: 'log', qty: 4 }
    p.activeSlot = 2
    p.carried = 'log'
    exec(sim, { type: 'interact', playerId: P, targetId: stall.id })
    expect(s.coins).toBe(4)
    expect(countItem(p.backpack, 'bench')).toBe(1)
    p.activeSlot = 0
    p.cooldown = 0
    exec(sim, { type: 'interact', playerId: P, targetId: stall.id })
    expect(s.coins).toBe(4 + (ITEMS.bench.price as number))
  })

  it('nothing to sell is a gentle rejection', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const stall = makeBuilding(s, 'marketStall', Math.floor(p.x) + 1, Math.floor(p.z) - 1)
    expect(rejection(exec(sim, { type: 'interact', playerId: P, targetId: stall.id }))).toMatch(/Pick something to sell/)
  })

  it('hand sales count as the stall\u2019s takings', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const stall = makeBuilding(s, 'marketStall', Math.floor(p.x) + 1, Math.floor(p.z) - 1)
    p.backpack[0] = { item: 'plank', qty: 10 }
    exec(sim, { type: 'interact', playerId: P, targetId: stall.id })
    expect(stall.today).toBe(30)
  })
})

describe('request board', () => {
  function setup() {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const board = makeBuilding(s, 'requestBoard', Math.floor(p.x) + 1, Math.floor(p.z))
    run(sim, 5)
    return { sim, s, p, board }
  }

  it('fills up to three requests, each with an item, quantity and reward', () => {
    const { board } = setup()
    expect(board.requests).toHaveLength(TUNING.maxRequests)
    for (const r of board.requests) {
      expect(['bench', 'birdhouse', 'fence']).toContain(r.item)
      expect(r.qty).toBeGreaterThanOrEqual(1)
      expect(r.reward).toBeGreaterThan((ITEMS[r.item].price as number) * r.qty)
    }
  })

  it('fulfilling pays the reward, removes the items, and a replacement arrives after the delay', () => {
    const { sim, s, p, board } = setup()
    const r = board.requests[0]!
    p.backpack[0] = { item: r.item, qty: r.qty }
    const coins = s.coins
    exec(sim, { type: 'fulfilRequest', playerId: P, boardId: board.id, requestId: r.id })
    expect(s.coins).toBe(coins + r.reward)
    expect(countItem(p.backpack, r.item)).toBe(0)
    expect(board.requests).toHaveLength(TUNING.maxRequests - 1)
    run(sim, TUNING.requestRefillTicks - 5)
    expect(board.requests).toHaveLength(TUNING.maxRequests - 1)
    run(sim, 10)
    expect(board.requests).toHaveLength(TUNING.maxRequests)
    expect(board.requests.some((q) => q.id === r.id)).toBe(false)
  })

  it('refuses when you lack the items', () => {
    const { sim, board } = setup()
    const r = board.requests[0]!
    expect(rejection(exec(sim, { type: 'fulfilRequest', playerId: P, boardId: board.id, requestId: r.id }))).toMatch(/Needs/)
  })

  it('an ignored request stays open with its full reward across many days', () => {
    const { sim, board } = setup()
    const before = JSON.stringify(board.requests)
    run(sim, TUNING.dayTicks * 3)
    expect(JSON.stringify(board.requests)).toBe(before)
  }, 60_000)
})

describe('crafted decorations', () => {
  it('placing a bench takes it from the backpack; picking it up puts it back', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    s.unlockedBuildings.push('bench')
    p.backpack[0] = { item: 'bench', qty: 1 }
    const x = Math.floor(p.x) + 2
    const z = Math.floor(p.z)
    exec(sim, { type: 'placeBlueprint', playerId: P, building: 'bench', x, z, rot: 0 })
    expect(countItem(p.backpack, 'bench')).toBe(0)
    const id = s.map.occupant[tileIndex(s, x, z)] as string
    expect(s.entities[id]?.kind).toBe('building')
    exec(sim, { type: 'pickUpBuilding', playerId: P, id })
    expect(s.entities[id]).toBeUndefined()
    expect(countItem(p.backpack, 'bench')).toBe(1)
  })
})

describe('review fixes', () => {
  it('an unsellable highlighted slot falls back to the item last picked up', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const stall = makeBuilding(s, 'marketStall', Math.floor(p.x) + 1, Math.floor(p.z) - 1)
    p.backpack[0] = { item: 'sapling', qty: 2 }
    p.backpack[1] = { item: 'plank', qty: 10 }
    p.activeSlot = 0
    p.carried = 'plank'
    exec(sim, { type: 'interact', playerId: P, targetId: stall.id })
    expect(s.coins).toBe(10 * (ITEMS.plank.price as number))
    expect(countItem(p.backpack, 'sapling')).toBe(2)
  })
})
