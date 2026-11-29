import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createSim, defaultSettings, newGame, serialize } from '../sim'
import { dayNumber } from '../sim/time'
import { deleteTown, exportText, importTown, listTowns, loadTown, parseSaveText, SAVE_FORMAT_VERSION, saveTown, SaveError } from './saves'

function playedState() {
  const sim = createSim(newGame({ ...defaultSettings('SAVE-1'), townName: 'Fernbrook' }))
  sim.submit({ type: 'setMoveInput', playerId: 'p1', x: 1, y: 0 })
  for (let i = 0; i < 60; i++) sim.tick()
  const s = sim.getState()
  s.coins = 42
  s.players.p1!.backpack[0] = { item: 'plank', qty: 17 }
  return s
}

describe('saves', () => {
  it('round trip: the loaded state equals the saved state', async () => {
    const s = playedState()
    await saveTown('a', s)
    const loaded = await loadTown('a')
    expect(serialize(loaded)).toBe(serialize(s))
  })

  it('a loaded town keeps simulating identically', async () => {
    const s = playedState()
    await saveTown('b', s)
    const loaded = await loadTown('b')
    const a = createSim(JSON.parse(serialize(s)))
    const b = createSim(loaded)
    for (let i = 0; i < 100; i++) { a.tick(); b.tick() }
    expect(serialize(b.getState())).toBe(serialize(a.getState()))
  })

  it('lists, continues and deletes towns', async () => {
    await saveTown('c', playedState())
    expect((await listTowns()).some((t) => t.id === 'c' && t.townName === 'Fernbrook' && t.coins === 42)).toBe(true)
    await deleteTown('c')
    expect((await listTowns()).some((t) => t.id === 'c')).toBe(false)
    await expect(loadTown('c')).rejects.toBeInstanceOf(SaveError)
  })

  it('the town list shows the same day as the in-game clock', async () => {
    const st = playedState()
    st.tick = 7000 // 73% through day 1 of the tick count, but past midnight on the clock
    await saveTown('day', st)
    expect((await listTowns()).find((t) => t.id === 'day')?.day).toBe(dayNumber(st))
    expect(dayNumber(st)).toBe(2)
  })

  it('export then import creates a new playable town', async () => {
    const s = playedState()
    const before = (await listTowns()).length
    const id = await importTown(exportText(s))
    expect((await listTowns()).length).toBe(before + 1)
    expect(serialize(await loadTown(id))).toBe(serialize(s))
  })

  it('carries a format version', () => {
    const f = JSON.parse(exportText(playedState()))
    expect(f.formatVersion).toBe(SAVE_FORMAT_VERSION)
    expect(f.townName).toBe('Fernbrook')
  })

  it('rejects invalid files without touching existing saves', async () => {
    await saveTown('keep', playedState())
    const before = JSON.stringify(await listTowns())
    await expect(importTown('not json at all')).rejects.toThrow(/not a Cozy Does It save/)
    await expect(importTown(JSON.stringify({ hello: 'world' }))).rejects.toThrow(/not a Cozy Does It save/)
    const damaged = JSON.parse(exportText(playedState()))
    damaged.state.map.terrain = [1, 2, 3]
    await expect(importTown(JSON.stringify(damaged))).rejects.toThrow(/damaged/)
    expect(JSON.stringify(await listTowns())).toBe(before)
  })

  it('rejects saves from a newer version', () => {
    const f = JSON.parse(exportText(playedState()))
    f.formatVersion = SAVE_FORMAT_VERSION + 1
    expect(() => parseSaveText(JSON.stringify(f))).toThrow(/newer version/)
  })
})
